// site/3d.html controller: recipes -> 3D, colours, sprite, STL/GLB/PNG downloads and AI prompt.
import { loadManifold } from "./cad/shapes.mjs";
import { buildParts } from "./cad/build.mjs";
import { toStl } from "./cad/stl.mjs";
import { toGlb } from "./cad/glb.mjs";
import { checkPrint } from "./cad/check.mjs";
import { createViewer } from "./three-scene.mjs";
import { voxelizeRecipe, makeStripCanvas, colourHex } from "./recipe-voxels.js";
import { draw, fitScale } from "./stack.js";

const byId = (id) => document.getElementById(id);
const statusEl = byId("status");
const SWATCHES = ["#b5402f", "#d9822b", "#e8c547", "#5c8f3e", "#3f6fa8", "#7d5ba6", "#ede0c4", "#8b8f94", "#7a5230"];
const SAMPLE_NAMES = ["shed", "barn", "house", "cart", "well", "windmill", "pumpkin"];

const SHED = {
  name: "shed", size: [24, 20, 22],
  palette: { red: "#b5402f", slate: "#4d5866", cream: "#ede0c4" },
  parts: [
    { name: "wall", shape: "box", at: [3, 3, 0], size: [18, 14, 10], colour: "red" },
    { name: "roof", shape: "gable", along: "y", at: [1, 1, 10], size: [22, 18, 10], colour: "slate" },
    { name: "doorway", shape: "box", at: [9, 15, 0], size: [6, 2, 8], cut: true },
    { name: "door", shape: "box", at: [9, 15, 0], size: [6, 1, 8], colour: "cream" },
  ],
};

let M = null;
let recipe = structuredClone(SHED);
let parts = [];
let viewer = null;
let selected = null;
const templateRecipes = new Map();

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.className = isError ? "status error" : "status";
}

function heightCm() {
  const v = Number(byId("height-cm").value);
  return Number.isFinite(v) && v > 0 ? Math.min(40, v) : 8;
}

function freeParts() {
  for (const p of parts) p.solid.delete();
  parts = [];
}

function drawSpritePane() {
  const vox = voxelizeRecipe(recipe);
  const { canvas, meta } = makeStripCanvas(vox);
  const target = byId("mini-sprite");
  const ctx = target.getContext("2d");
  ctx.clearRect(0, 0, target.width, target.height);
  const scale = Math.min(9, fitScale(meta, target.width - 48, target.height - 48, 9) * 1.35);
  const lift = (meta.count * meta.spacing + meta.slice_h * meta.squash) * scale * 0.42;
  draw(ctx, canvas, meta, target.width / 2, target.height / 2 + lift, 0.65, scale, { frame: 0 });
}

function renderPartsList() {
  const wrap = byId("parts");
  wrap.textContent = "";
  const seen = new Map();
  for (const p of parts) {
    if (!seen.has(p.name)) seen.set(p.name, []);
    seen.get(p.name).push(p);
  }
  if (!selected || !seen.has(selected)) selected = seen.keys().next().value;
  for (const [name, list] of seen) {
    const row = document.createElement("div");
    row.className = "part-row";
    row.dataset.part = name;
    const head = document.createElement("button");
    head.type = "button";
    head.className = "part-head";
    head.setAttribute("aria-expanded", String(selected === name));
    const left = document.createElement("span");
    left.className = "part-left";
    const sw = document.createElement("span");
    sw.className = "swatch";
    const hex = colourHex(list[0].colour, recipe.palette);
    sw.style.background = hex;
    const label = document.createElement("span");
    label.textContent = name;
    left.append(sw, label);
    const hint = document.createElement("span");
    hint.className = "muted";
    hint.textContent = selected === name ? "Pick colour" : "Tap to change";
    head.append(left, hint);
    head.addEventListener("click", () => { selected = selected === name ? null : name; renderPartsList(); });
    row.append(head);

    if (selected === name) {
      const swatches = document.createElement("div");
      swatches.className = "swatches";
      const all = [...SWATCHES, ...(Object.values(recipe.palette || {}).filter((c) => !SWATCHES.includes(c)))];
      for (const c of [...new Set(all)]) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "swatch-btn";
        b.style.background = c;
        b.setAttribute("aria-label", `Set ${name} colour to ${c}`);
        b.dataset.colour = c;
        b.setAttribute("aria-pressed", String(hex.toLowerCase() === c.toLowerCase()));
        b.addEventListener("click", () => applyColour(name, c));
        swatches.append(b);
      }
      const custom = document.createElement("label");
      custom.className = "custom-colour";
      const input = document.createElement("input");
      input.type = "color";
      input.value = hex;
      input.setAttribute("aria-label", `Custom colour for ${name}`);
      input.addEventListener("input", () => applyColour(name, input.value));
      custom.append(input, "Custom");
      swatches.append(custom);
      row.append(swatches);
    }
    wrap.append(row);
  }
}

function applyColour(name, hex) {
  const want = hex.toLowerCase();
  const hexOrName = Object.entries(recipe.palette || {}).find(([, v]) => String(v).toLowerCase() === want)?.[0] || want;
  recipe = structuredClone(recipe);
  for (const p of recipe.parts) if (p.name === name && !p.cut) p.colour = hexOrName;
  viewer.recolourPart(name, want);
  rebuildSolidsOnly();
  renderPartsList();
  drawSpritePane();
  viewer.snapshot(byId("mini-3d"));
  setStatus(`${recipe.name}: ${name} colour changed. Tap another part or download.`);
}

function rebuildSolidsOnly() {
  freeParts();
  parts = buildParts(M, recipe);
}

function updatePrintInfo() {
  const r = checkPrint(M, parts, { heightCm: heightCm() });
  byId("print-info").textContent = `${r.sizeText} ${r.problems.length ? r.problems.join(" ") : "Ready to print."}`;
}

function loadRecipe(next, label = "") {
  const built = buildParts(M, next);
  freeParts();
  recipe = structuredClone(next);
  parts = built;
  viewer.setModel(parts, recipe);
  renderPartsList();
  drawSpritePane();
  viewer.frame();
  viewer.snapshot(byId("mini-3d"));
  updatePrintInfo();
  byId("recipe-input").value = JSON.stringify(recipe, null, 1);
  setStatus(`${recipe.name} ready${label ? ` (${label})` : ""}: ${parts.length} parts. Drag the model to turn it.`);
}

function saveBytes(bytes, filename, mime) {
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

byId("dl-stl").addEventListener("click", () => {
  try {
    const { bytes } = toStl(M, parts, { heightCm: heightCm() });
    saveBytes(bytes, `${recipe.name}-${heightCm()}cm.stl`, "model/stl");
    setStatus(`Downloaded ${recipe.name} STL at ${heightCm()} cm tall.`);
  } catch (err) { setStatus(`STL failed: ${err.message}`, true); }
});

byId("dl-glb").addEventListener("click", () => {
  try {
    const bytes = toGlb(parts, { palette: recipe.palette, heightCm: heightCm() });
    saveBytes(bytes, `${recipe.name}.glb`, "model/gltf-binary");
    setStatus(`Downloaded ${recipe.name} GLB with named coloured parts.`);
  } catch (err) { setStatus(`GLB failed: ${err.message}`, true); }
});

byId("dl-png").addEventListener("click", () => {
  const vox = voxelizeRecipe(recipe);
  const { canvas, meta } = makeStripCanvas(vox);
  const out = document.createElement("canvas");
  out.width = 720; out.height = 720;
  const ctx = out.getContext("2d");
  const scale = Math.min(12, fitScale(meta, 620, 620, 12) * 1.35);
  draw(ctx, canvas, meta, 360, 360 + (meta.count * meta.spacing + meta.slice_h * meta.squash) * scale * 0.42, 0.65, scale, { frame: 0 });
  out.toBlob((blob) => {
    if (!blob) return setStatus("PNG export failed.", true);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${recipe.name}-sprite.png`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    setStatus(`Downloaded ${recipe.name} pixel sprite PNG.`);
  }, "image/png");
});

byId("height-cm").addEventListener("change", () => updatePrintInfo());

byId("build-recipe").addEventListener("click", () => {
  try {
    const parsed = JSON.parse(byId("recipe-input").value);
    if (!parsed || !Array.isArray(parsed.size) || parsed.size.length !== 3 || !Array.isArray(parsed.parts)) {
      throw new Error('a recipe needs "size": [w, l, h] and a "parts" list');
    }
    loadRecipe(parsed, "pasted recipe");
  } catch (err) {
    setStatus(`Could not build that recipe: ${err.message}`, true);
  }
});

byId("copy-prompt").addEventListener("click", async () => {
  try {
    const guide = await fetch("./RECIPES.md").then((r) => {
      if (!r.ok) throw new Error(`RECIPES.md HTTP ${r.status}`);
      return r.text();
    });
    const wish = byId("wish-input").value.trim() || "a charming farm building with clear parts";
    const text = `${guide}\n\n---\nWrite ONE recipe in JSON only (no markdown fences) for this wish: ${wish}\n`;
    byId("prompt-preview").hidden = false;
    byId("prompt-preview").textContent = text;
    await navigator.clipboard.writeText(text);
    byId("copy-prompt").textContent = "Copied prompt!";
    setStatus("Prompt copied. Paste it into any AI, then paste the JSON it gives back into the box below.");
    setTimeout(() => { byId("copy-prompt").textContent = "Copy prompt for your AI"; }, 2000);
  } catch (err) {
    byId("prompt-preview").hidden = false;
    setStatus(`Could not copy automatically: ${err.message}. The prompt is selected below.`, true);
    getSelection()?.selectAllChildren(byId("prompt-preview"));
  }
});

async function start() {
  const names = ["shed", ...SAMPLE_NAMES.slice(1)];
  const chips = byId("templates");
  templateRecipes.set("shed", structuredClone(SHED));
  names.forEach((name, i) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.dataset.template = name;
    chip.textContent = name[0].toUpperCase() + name.slice(1);
    chip.addEventListener("click", async () => {
      try {
        let r = templateRecipes.get(name);
        if (!r) {
          const res = await fetch(`./templates/${name}/recipe.json`);
          if (!res.ok) throw new Error(`could not load ${name} recipe`);
          r = await res.json();
          templateRecipes.set(name, r);
        }
        loadRecipe(structuredClone(r), i === 0 ? "starter" : "farm template");
      } catch (err) { setStatus(err.message, true); }
    });
    chips.append(chip);
  });
  M = await loadManifold();
  viewer = createViewer(byId("stage"));
  loadRecipe(structuredClone(SHED), "starter");
  window.__recipe3dReady = true;
}

start().catch((err) => {
  setStatus(`The 3D page did not load: ${err.message}`, true);
  console.error(err);
});
