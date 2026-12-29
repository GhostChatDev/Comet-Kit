// site/character.html: words -> 3D recipe -> walking sprite sheet. Runs on the device.
import { heroFromWords } from "./character-words.js";
import { readHeroInput, heroBuildMessage } from "./character-input.js";
import { makeHeroSheet } from "./character-walk.js";
import { findProblems } from "./recipe-rules.js";
import { FACINGS } from "./turn-sheet.js";
import { exportRecipe } from "./recipe-export.js";
import { drawStill, blankPicture, cellSize, dayTint, stillSource } from "./lit-still.js";

const byId = (id) => document.getElementById(id);
const STORAGE_KEY = "comet.hero";
let current = null; // { words, recipe, sheet, still, cell }
const urls = [];

function say(text, bad = false) {
  byId("status").textContent = text;
  byId("status").className = bad ? "status error" : "status";
}

function clearLinks() {
  urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
  for (const id of ["dl-png", "dl-json", "dl-recipe"]) {
    const a = byId(id);
    a.removeAttribute("href");
    a.removeAttribute("download");
    a.setAttribute("aria-disabled", "true");
  }
}

function offer(id, data, filename, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  urls.push(url);
  const a = byId(id);
  Object.assign(a, { href: url, download: filename });
  a.removeAttribute("aria-disabled");
}

function rgbaCanvas(rgba, width, height) {
  const c = document.createElement("canvas");
  c.width = width; c.height = height;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(width, height);
  img.data.set(rgba);
  ctx.putImageData(img, 0, 0);
  return c;
}

function build(wordsText) {
  const input = readHeroInput(wordsText);
  if (input.empty) {
    say(heroBuildMessage(heroFromWords("blue knight"), input), true);
    return false;
  }
  const words = String(wordsText || "").trim();
  const recipe = heroFromWords(words);
  const problems = findProblems(recipe);
  if (problems.length) { say(problems.join("\n"), true); return false; }
  const sheet = makeHeroSheet(words, { directions: 4, scale: 2 });
  if (sheet.problems?.length) { say(sheet.problems.join("\n"), true); return false; }
  clearLinks();
  const made = exportRecipe(recipe);
  const thing = stillSource(made);
  const cell = cellSize(made.meta, 2);
  current = { words, recipe, sheet, still: thing, cell, made };

  const pngCanvas = rgbaCanvas(sheet.rgba, sheet.width, sheet.height);
  offer("dl-png", (() => { const b = pngCanvas.toDataURL("image/png"); return b; })().slice(0, 0) || dataUrlBlob(pngCanvas), `${recipe.name}_walk.png`, "image/png");
  offer("dl-json", `${JSON.stringify(sheet.meta, null, 2)}\n`, `${recipe.name}_walk.json`, "application/json");
  offer("dl-recipe", `${JSON.stringify(recipe, null, 1)}\n`, `${recipe.name}.json`, "application/json");

  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ words, recipe })); } catch { /* private mode: fine */ }
  say(heroBuildMessage(recipe, input));
  return true;
}

function dataUrlBlob(canvas) {
  // Synchronous data URL -> Blob without fetch: decode base64 by hand.
  const b64 = canvas.toDataURL("image/png").split(",")[1];
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: "image/png" });
}

// Animate the 4 facing walk loops and a slow turn of the 3D stand-in view.
let frameTick = 0, lastTime = 0, turnAngle = 0, dragX = null, manualAngle = 0.5;
function tick(now) {
  requestAnimationFrame(tick);
  if (now - lastTime < 100) return; // 10 fps, matching the walk fps
  lastTime = now;
  frameTick = (frameTick + 1) % 8;
  turnAngle += 0.05;
  if (!current) return;
  const { sheet } = current;
  const [cw, ch] = sheet.meta.cell;
  const views = FACINGS[4];
  const canvas = byId("walk");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#e5e8df";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Cut each cell down to the hero around its feet, so it is big enough to see on a phone.
  const [footX, footY] = sheet.meta.pivot;
  const cut = { w: Math.min(cw, 56), h: Math.min(ch, 96) };
  const sx = Math.max(0, Math.min(cw - cut.w, footX - cut.w / 2));
  const sy = Math.max(0, Math.min(ch - cut.h, footY + 12 - cut.h));
  const column = canvas.width / views.length;
  const zoom = Math.min(column / cut.w, (canvas.height - 24) / cut.h);
  views.forEach((view, v) => {
    const row = sheet.meta.rows.find((r) => r.view === view && r.clip === "walk");
    if (!row) return;
    ctx.drawImage(sheetCanvas(current), (frameTick % row.frames) * cw + sx, row.y + sy, cut.w, cut.h,
      v * column + (column - cut.w * zoom) / 2, 24, cut.w * zoom, cut.h * zoom);
    ctx.fillStyle = "#333"; ctx.font = "20px system-ui"; ctx.textAlign = "center";
    ctx.fillText(view, (v + 0.5) * column, 20);
  });
  // Turning view on #stage (2D render of the standing recipe at 16 angles).
  drawTurn(turnAngle + manualAngle);
}

let cachedSheetCanvas = null;
function sheetCanvas(cur) {
  if (!cachedSheetCanvas) cachedSheetCanvas = rgbaCanvas(cur.sheet.rgba, cur.sheet.width, cur.sheet.height);
  return cachedSheetCanvas;
}

function drawTurn(angle) {
  const { made } = current;
  const stage = byId("stage");
  const w = stage.width || 600, h = stage.height || 300;
  const out = blankPicture(w, h);
  drawStill(out, stillSource(made), angle, 6, w / 2, h - 36, { frame: 0, tint: dayTint(12), shadow: false, outline: true });
  const c = rgbaCanvas(out.data, w, h);
  const ctx = stage.getContext("2d");
  ctx.fillStyle = "#eef0e8"; ctx.fillRect(0, 0, stage.width, stage.height);
  ctx.drawImage(c, 0, 0);
}

byId("make").addEventListener("click", () => {
  cachedSheetCanvas = null;
  build(byId("words").value);
});
byId("words").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { cachedSheetCanvas = null; build(byId("words").value); }
});
byId("stage").addEventListener("pointerdown", (e) => { dragX = e.clientX; byId("stage").setPointerCapture(e.pointerId); });
byId("stage").addEventListener("pointermove", (e) => {
  if (dragX === null) return;
  manualAngle += (e.clientX - dragX) * 0.02; dragX = e.clientX;
  if (current) drawTurn(manualAngle);
});
for (const ev of ["pointerup", "pointercancel"]) byId("stage").addEventListener(ev, () => { dragX = null; });

// Pick up a saved hero or start with the default; keep localStorage shape { words, recipe }.
let initialWords = byId("words").value;
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  if (saved && typeof saved.words === "string") initialWords = saved.words;
} catch { /* ignore bad storage */ }
byId("words").value = initialWords;
byId("stage").width = 600; byId("stage").height = 300;
build(initialWords);
requestAnimationFrame(tick);
