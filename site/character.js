// site/character.html: words -> 3D recipe -> walking sprite sheet. Runs on the device.
import { understand, spoken } from "./hero-words.js";
import { readHeroInput, heroBuildMessage } from "./character-input.js";
import { makeHeroSheet } from "./character-walk.js";
import { findProblems } from "./recipe-rules.js";
import { FACINGS } from "./turn-sheet.js";
import { createHeroStage } from "./hero-stage.js";
import { deviceStore, readHero, writeHero } from "./hero-store.js";

const byId = (id) => document.getElementById(id);
const store = deviceStore();
let current = null, stage = null; // current: { recipe, sheet }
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

// The saved hero, or (with words) a new one that the other hero pages then have too.
function build(wordsText) {
  const saved = readHero(store);
  let { recipe, look } = saved, input = null;
  if (wordsText !== undefined) {
    input = readHeroInput(wordsText);
    if (input.empty) {
      say(heroBuildMessage(recipe, input), true);
      return false;
    }
    const got = understand(wordsText);
    if (!got.hero) { // nothing the hero maker knows: the hero stays
      say(spoken(got), true);
      return false;
    }
    recipe = got.hero;
    input.said = spoken(got);
    if (saved.look === "classic") look = "blocks";
  }
  const problems = findProblems(recipe);
  if (problems.length) { say(problems.join("\n"), true); return false; }
  stage.show(recipe, look);
  if (input) writeHero(store, { recipe, start: recipe, look, words: String(wordsText).trim() });
  say(input ? `${input.said} Saved on this device.` : saved.problem || "Your hero is ready.");
  // The walk sheet is the slow step: the hero is on the stage first.
  clearLinks();
  current = cachedSheetCanvas = null;
  setTimeout(() => walkSheet(recipe));
  return true;
}

function walkSheet(recipe) {
  const sheet = makeHeroSheet(recipe, { directions: 4, scale: 2 });
  if (sheet.problems?.length) { say(sheet.problems.join("\n"), true); return; }
  clearLinks();
  current = { recipe, sheet };
  offer("dl-png", dataUrlBlob(rgbaCanvas(sheet.rgba, sheet.width, sheet.height)), `${recipe.name}_walk.png`, "image/png");
  offer("dl-json", `${JSON.stringify(sheet.meta, null, 2)}\n`, `${recipe.name}_walk.json`, "application/json");
  offer("dl-recipe", `${JSON.stringify(recipe, null, 1)}\n`, `${recipe.name}.json`, "application/json");
  drawWalk();
  window.__heroReady = true;
}

function dataUrlBlob(canvas) {
  // Synchronous data URL -> Blob without fetch: decode base64 by hand.
  const b64 = canvas.toDataURL("image/png").split(",")[1];
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: "image/png" });
}

// Animate the 4 facing walk loops; they stand still with reduced motion or out of sight.
let frameTick = 0, lastTime = 0;
function tick(now) {
  requestAnimationFrame(tick);
  if (now - lastTime < 100 || !current) return; // 10 fps, matching the walk fps
  lastTime = now;
  const box = byId("walk").getBoundingClientRect();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || box.top > innerHeight || box.bottom < 0) return;
  frameTick = (frameTick + 1) % 8;
  drawWalk();
}

function drawWalk() {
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
}

let cachedSheetCanvas = null;
function sheetCanvas(cur) {
  if (!cachedSheetCanvas) cachedSheetCanvas = rgbaCanvas(cur.sheet.rgba, cur.sheet.width, cur.sheet.height);
  return cachedSheetCanvas;
}

byId("make").addEventListener("click", () => stage && build(byId("words").value));
byId("words").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && stage) build(byId("words").value);
});
addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); }); // another page changed the hero

const saved = readHero(store);
byId("words").value = saved.words || "";
createHeroStage(byId("stage")).then((made) => {
  stage = made;
  build();
  requestAnimationFrame(tick);
}).catch((err) => {
  say(`The hero did not load: ${err.message}`, true);
  console.error(err);
});
