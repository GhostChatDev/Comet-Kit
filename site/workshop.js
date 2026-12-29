// site/workshop.html: a hero as parts. Pick a part, colour it, save it.
import { createViewer } from "./three-scene.mjs";
import { colourHex } from "./recipe-voxels.js";
import { heroFromWords } from "./character-words.js";
import { LEVELS, groupsOf, groupsFromWords, slug } from "./part-groups.js";
import { allParts, onePart } from "./workshop-export.js";
import { createExplode } from "./workshop-explode.js";

// cad/ sits beside the page in dist/site, and one level above it in the repository.
const CAD = /\/site\/[^/]*$/.test(location.pathname) ? "../cad/" : "./cad/";
const [{ loadManifold }, { buildParts }, { toGlb }, { toStl }] =
  await Promise.all(["shapes", "build", "glb", "stl"].map((name) => import(`${CAD}${name}.mjs`)));
const cad = { buildParts, toGlb, toStl };

const byId = (id) => document.getElementById(id);
const PRESETS = [["Knight", "knight"], ["Wizard", "wizard"], ["Robot", "robot"], ["Small hero", "small hero"]];
const SWATCHES = ["#b5402f", "#d9822b", "#e8c547", "#5c8f3e", "#3f6fa8", "#7d5ba6", "#ede6d6", "#8b8f94", "#26262b"];

let M, viewer, explode, recipe, groups = [], parts = [];
let level = "balanced", picked = null;

function say(text, error = false) {
  byId("status").textContent = text;
  byId("status").className = error ? "status error" : "status";
}

const button = (label, attrs, onClick, className = "btn") => {
  const b = Object.assign(document.createElement("button"), { type: "button", className, textContent: label });
  for (const [key, value] of Object.entries(attrs)) b.setAttribute(key, value);
  b.addEventListener("click", onClick);
  return b;
};

const pickedGroup = () => groups.find((g) => g.id === picked) || null;

/** The colour most of a group wears: the one "recolour" changes. */
function mainColour(group) {
  const size = new Map();
  for (const p of recipe.parts) {
    if (p.cut || !group.names.includes(p.name)) continue;
    size.set(p.colour, (size.get(p.colour) || 0) + p.size[0] * p.size[1] * p.size[2]);
  }
  return [...size].sort((a, b) => b[1] - a[1])[0]?.[0];
}

function showGroups() {
  byId("groups").replaceChildren(...groups.map((g) => {
    const b = button("", { "data-group": g.id, "aria-pressed": String(g.id === picked) }, () => pickGroup(g.id === picked ? null : g.id));
    const sw = Object.assign(document.createElement("span"), { className: "swatch" });
    sw.style.background = colourHex(mainColour(g), recipe.palette);
    b.append(sw, g.label);
    return b;
  }));
}

function pickGroup(id) {
  picked = id;
  const group = pickedGroup();
  viewer.highlight(group ? group.names : []);
  for (const b of byId("groups").children) b.setAttribute("aria-pressed", String(b.dataset.group === id));
  byId("picked").textContent = group?.label || "";
  byId("picked-tools").hidden = !group;
  byId("part-glb").disabled = byId("part-stl").disabled = !group;
  if (!group) return;
  byId("picked-names").textContent = `${group.label}: ${group.names.join(", ")}. A colour changes its main colour.`;
  const now = colourHex(mainColour(group), recipe.palette);
  const custom = Object.assign(document.createElement("input"), { type: "color", value: now });
  custom.addEventListener("change", () => recolour(custom.value));
  const label = Object.assign(document.createElement("label"), { className: "custom-colour" });
  label.append(custom, "Other colour");
  byId("swatches").replaceChildren(...SWATCHES.map((hex) => {
    const b = button("", { "aria-label": `Colour ${hex}`, "data-colour": hex, "aria-pressed": String(hex === now) }, () => recolour(hex), "swatch-btn");
    b.style.background = hex;
    return b;
  }), label);
}

function recolour(hex) {
  const group = pickedGroup(), old = mainColour(group);
  const next = structuredClone(recipe);
  const changed = next.parts.filter((p) => !p.cut && group.names.includes(p.name) && p.colour === old);
  for (const p of changed) p.colour = hex;
  recipe = next;
  explode.refresh(recipe, groups, parts);
  showGroups();
  pickGroup(group.id);
  byId("swatches").querySelector(`[data-colour="${hex}"]`)?.focus();
  say(`${group.label} is now ${hex}.`);
}

function split(next, text) {
  groups = next;
  explode.refresh(recipe, groups, parts);
  showGroups();
  pickGroup(null);
  say(text);
}

function splitByLevel(next) {
  level = next;
  for (const b of byId("levels").children) b.setAttribute("aria-pressed", String(b.dataset.level === level));
  split(groupsOf(recipe, level), `${groupsOf(recipe, level).length} parts.`);
}

function load(next, label) {
  const built = buildParts(M, next);
  parts.forEach((p) => p.solid.delete());
  parts = built;
  recipe = next;
  viewer.setModel(parts, recipe);
  splitByLevel(level);
  say(`${label} is ready: ${groups.length} parts.`);
}

function save(bytes, name, type) {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  say(`Saved ${name}.`);
}

const heightCm = () => Math.min(40, Math.max(1, Number(byId("height-cm").value) || 8));

function download(kind) {
  try {
    if (kind === "zip") return save(allParts(cad, M, recipe, groups, { heightCm: heightCm() }), `${slug(recipe.name)}-parts.zip`, "application/zip");
    const group = pickedGroup();
    save(onePart(cad, M, recipe, group, kind, { heightCm: heightCm() }), `${slug(recipe.name)}-${group.id}.${kind}`,
      kind === "glb" ? "model/gltf-binary" : "model/stl");
  } catch (err) { say(`Could not save: ${err.message}`, true); }
}

async function start() {
  M = await loadManifold();
  viewer = createViewer(byId("stage"), {
    onTap: (name) => pickGroup(groups.find((g) => g.names.includes(name))?.id || null),
    onRender: () => explode?.drawNames(),
  });
  explode = createExplode({ cad, M, viewer, save });
  byId("apart").addEventListener("shapes", () => viewer.highlight(pickedGroup()?.names || []));
  byId("presets").replaceChildren(...PRESETS.map(([label, words]) => button(label, { "data-preset": words }, () => load(heroFromWords(words), label))));
  byId("levels").replaceChildren(...LEVELS.map((l) => button(l[0].toUpperCase() + l.slice(1), { "data-level": l }, () => splitByLevel(l))));
  byId("words-form").addEventListener("submit", (e) => {
    e.preventDefault();
    load(heroFromWords(byId("words").value), "Your hero");
  });
  byId("split-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const { groups: named, unknown, missing } = groupsFromWords(recipe, byId("split-words").value);
    for (const b of byId("levels").children) b.setAttribute("aria-pressed", "false");
    const notes = [unknown.length && `I don't know: ${unknown.join(", ")}.`, missing.length && `This hero has no ${missing.join(", ")}.`];
    split(named, [`${named.length} parts.`, ...notes.filter(Boolean)].join(" "));
  });
  const turns = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] };
  byId("stage").addEventListener("keydown", (e) => {
    if (!turns[e.key]) return;
    e.preventDefault();
    viewer.turnBy(...turns[e.key]);
  });
  byId("part-glb").addEventListener("click", () => download("glb"));
  byId("part-stl").addEventListener("click", () => download("stl"));
  byId("all-zip").addEventListener("click", () => download("zip"));
  load(heroFromWords("knight"), "Knight");
  byId("all-zip").disabled = false;
  window.__workshop = { boxes: () => viewer.boxes(), names: () => explode.placed() };
  window.__workshopReady = true;
}

start().catch((err) => {
  say(`The workshop did not load: ${err.message}`, true);
  console.error(err);
});
