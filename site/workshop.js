// site/workshop.html: a hero as parts. Pick a part, colour or swap it, save it.
import { createViewer } from "./three-scene.mjs";
import { colourHex } from "./recipe-voxels.js";
import { CAST, heroOf } from "./cast.js";
import { understand, spoken } from "./hero-words.js";
import { LEVELS, groupsOf, groupsFromWords, slug } from "./part-groups.js";
import { allParts, onePart } from "./workshop-export.js";
import { createExplode } from "./workshop-explode.js";
import { createSwap } from "./workshop-swap.js";
import { createMoves } from "./workshop-moves.js";
import { placeOf } from "./part-swap.js";
import { deviceStore, followHero, goodHero, NOT_KEPT, readHero, writeHero } from "./hero-store.js";
import { openBrush } from "./brush-paint.mjs";

let brush = null; // what the paintbrush of Make and Moves put on this hero
import { loadEngine } from "./hero-engine.js";
import { LOOKS, MORE_LOOKS, dress, lookIn, lookOf } from "./looks.js";
import { createHistory } from "./hero-history.js";
import { createPictures } from "./workshop-pictures.js";
import { createWorkspace } from "./workspace.js";
import { heroAI } from "./ai-hero.js";

const byId = (id) => document.getElementById(id);
const SWATCHES = ["#b5402f", "#d9822b", "#e8c547", "#5c8f3e", "#3f6fa8", "#7d5ba6", "#ede6d6", "#8b8f94", "#26262b"];

let M, cad, viewer, explode, swap, moves, recipe, start, groups = [], parts = [];
const ALL_LOOKS = [...LOOKS, ...MORE_LOOKS];
let look = "blocks", clay = false, drawn; // the hero is `recipe`; `drawn` is the recipe of its look; `clay`: soft on the other pages, blocks here
let level = "balanced", typed = null, picked = null; // typed: the pieces named in words
const store = deviceStore(), history = createHistory(store, goodHero); // the same Undo as on Make

let unkept = false; // the device refused the last save
function say(text, error = false) {
  byId("status").textContent = unkept ? `${text} ${NOT_KEPT}` : text;
  byId("status").className = error ? "status error" : "status";
}

const button = (label, attrs, onClick, className = "btn") => {
  const b = Object.assign(document.createElement("button"), { type: "button", className, textContent: label });
  for (const [key, value] of Object.entries(attrs)) b.setAttribute(key, value);
  b.addEventListener("click", onClick);
  return b;
};

const pickedGroup = () => groups.find((g) => g.id === picked) || null;

/** The colour most of a group wears: in `from` (the hero, the one "recolour" changes; or as drawn). */
function mainColour(group, from = recipe) {
  const size = new Map();
  for (const p of from.parts) {
    if (p.cut || !group.names.includes(p.name)) continue;
    size.set(p.colour, (size.get(p.colour) || 0) + p.size[0] * p.size[1] * p.size[2]);
  }
  return [...size].sort((a, b) => b[1] - a[1])[0]?.[0];
}

function showGroups() {
  byId("groups").replaceChildren(...groups.map((g) => {
    const b = button("", { "data-group": g.id, "aria-pressed": String(g.id === picked) }, () => pickGroup(g.id === picked ? null : g.id));
    const sw = Object.assign(document.createElement("span"), { className: "swatch" });
    sw.style.background = colourHex(mainColour(g, drawn), drawn.palette);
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
  const now = colourHex(mainColour(group, drawn), drawn.palette);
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
  for (const p of next.parts) if (!p.cut && group.names.includes(p.name) && p.colour === old) p.colour = hex;
  change(next, `${group.label} is now ${hex}.`);
  byId("swatches").querySelector(`[data-colour="${hex}"]`)?.focus();
}

// Draw the hero with the split, the picked part and the save as they are.
function show(next, { keepView = true } = {}) {
  const dressed = dress(next, look, brush && openBrush(brush));
  const built = cad.buildParts(M, dressed);
  parts.forEach((p) => p.solid.delete());
  [parts, recipe, drawn] = [built, next, dressed];
  if (!keepView) viewer.home(); // the explode step below puts the new shapes on the stage, once
  groups = typed === null ? groupsOf(drawn, level) : groupsFromWords(drawn, typed).groups;
  explode.refresh(drawn, groups, parts);
  moves.refresh(drawn);
  for (const b of byId("looks").children) b.setAttribute("aria-pressed", String(b.dataset.look === look));
  for (const b of byId("levels").children) b.setAttribute("aria-pressed", String(typed === null && b.dataset.level === level));
  showGroups();
  pickGroup(groups.some((g) => g.id === picked) ? picked : null);
  buttons();
  swap.show();
  unkept = !writeHero(store, { recipe, start, look, clay, brush });
}

const now = () => ({ recipe, start, look, clay, brush });
const wear = (id) => { ({ look, clay } = lookOf(id)); };
function buttons() {
  byId("undo").disabled = !history.can().undo;
  byId("redo").disabled = !history.can().redo;
}

/** Undo or Redo: the hero, its look and where Start again goes. */
function travel(way, text) {
  const hero = history[way](now());
  if (!hero) return;
  [look, clay, start, brush] = [hero.look || look, Boolean(hero.clay), hero.start || hero.recipe, hero.brush];
  show(hero.recipe);
  say(text);
}

/** A new hero from the words box, a preset or the save: Undo goes back to the one before. */
function load(next, label, first = next, paint = null) {
  if (recipe) history.push(now());
  brush = paint;
  [start, picked] = [first, null];
  show(next, { keepView: false });
  say(`${label} is ready: ${groups.length} parts.`);
}

/** Another hero in the place of this one: no paint of the old one on it, and Start again comes back to it. */
function replace(next, text, as = null) {
  history.push(now());
  if (as) wear(as);
  [brush, start, picked] = [null, next, null];
  show(next, { keepView: false });
  say(text);
}

/** The same hero, changed: Undo goes back. */
function change(next, text) {
  history.push(now());
  show(next);
  say(text);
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
    if (kind === "zip") return save(allParts(cad, M, drawn, groups, { heightCm: heightCm() }), `${slug(recipe.name)}-parts.zip`, "application/zip");
    const group = pickedGroup();
    save(onePart(cad, M, drawn, group, kind, { heightCm: heightCm() }), `${slug(recipe.name)}-${group.id}.${kind}`,
      kind === "glb" ? "model/gltf-binary" : "model/stl");
  } catch (err) { say(`Could not save: ${err.message}`, true); }
}

// "Open" in the gallery asks for a hero and a look. Undo brings back the hero that was here.
function openAsked(asked) {
  const words = asked.get("hero");
  if (!words) return;
  replace(heroOf(words), "Opened. Undo brings back your hero.", ALL_LOOKS.find((l) => l.id === asked.get("look"))?.id);
  window.history.replaceState(null, "", location.pathname); // a reload keeps what you do next
}

async function begin() {
  ({ M, cad } = await loadEngine());
  viewer = createViewer(byId("stage"), {
    stage: true,
    onTap: (name) => {
      pickGroup(groups.find((g) => g.names.includes(name))?.id || null);
      swap.choose(placeOf(name));
    },
    onRender: () => explode?.drawNames(),
  });
  explode = createExplode({ cad, M, viewer, save });
  const pictures = createPictures({ cad, M, box: byId("choices") });
  swap = createSwap({ button, recipe: () => recipe, change, replace, picture: (b, hero, first, place) => pictures.add(b, hero, look, first, place) });
  moves = createMoves({ button, viewer });
  byId("apart").addEventListener("shapes", () => viewer.highlight(pickedGroup()?.names || []));
  byId("presets").replaceChildren(...CAST.map(([label, words]) => {
    const b = button(label, { "data-preset": words }, () => load(heroOf(words), label));
    b.prepend(Object.assign(document.createElement("img"), { src: `./assets/heroes/${words.split(" ")[0]}.png`, alt: "", width: 56, height: 56 }));
    return b;
  }));
  byId("looks").replaceChildren(...ALL_LOOKS.map((l) => button(l.label, { "data-look": l.id }, () => {
    if (l.id === look && !clay) return;
    history.push(now());
    wear(l.id);
    show(recipe);
    say(`${l.label} look.`);
  })));
  byId("levels").replaceChildren(...LEVELS.map((l) => button(l[0].toUpperCase() + l.slice(1), { "data-level": l }, () => {
    [level, typed, picked] = [l, null, null];
    show(recipe);
    say(`${groups.length} parts.`);
  })));
  byId("words-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const got = understand(byId("words").value);
    if (!got.hero) return say(spoken(got), true); // nothing known: the hero stays
    load(got.hero, "Your hero");
    say(`${byId("status").textContent} ${spoken(got)}`);
  });
  heroAI(byId("ai"), { now: () => byId("words").value.trim(), wear(got) {
    byId("words").value = got.words;
    replace(got.hero, got.text, ALL_LOOKS.find((l) => l.id === got.look)?.id); // Undo brings back the hero and its look
  } });
  byId("split-form").addEventListener("submit", (e) => {
    e.preventDefault();
    [typed, picked] = [byId("split-words").value, null];
    const { unknown, missing } = groupsFromWords(drawn, typed);
    show(recipe);
    const notes = [unknown.length && `I don't know: ${unknown.join(", ")}.`, missing.length && `This hero has no ${missing.join(", ")}.`];
    say([`${groups.length} parts.`, ...notes.filter(Boolean)].join(" "));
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
  byId("undo").addEventListener("click", () => travel("undo", "Undone."));
  byId("redo").addEventListener("click", () => travel("redo", "Done again."));
  addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (!(e.ctrlKey || e.metaKey) || !["z", "y"].includes(key) || e.target.matches?.("input[type=text], input[type=number], textarea")) return;
    e.preventDefault();
    byId(key === "y" || e.shiftKey ? "redo" : "undo").click();
  });
  createWorkspace();
  byId("again").addEventListener("click", () => change(start, "Back to the hero you started with."));
  const hero = readHero(store);
  const kept = store.getItem("comet.workshop") !== null || hero.words;
  [look, clay] = [hero.clay ? hero.look : lookIn(hero), Boolean(hero.clay)];
  load(hero.recipe, kept && !hero.problem ? "Your saved hero" : "Knight", hero.start, hero.brush);
  if (hero.problem) say(hero.problem, true);
  openAsked(new URLSearchParams(location.search));
  byId("all-zip").disabled = false;
  window.__workshop = { boxes: () => viewer.boxes(), names: () => explode.placed(), pose: (id, t) => moves.at(id, t) };
  window.__workshopReady = window.__heroReady = true;
  followHero(store);
  addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); }); // another page changed the hero
}

begin().catch((err) => {
  say(`The workshop did not load: ${err.message}`, true);
  console.error(err);
});
