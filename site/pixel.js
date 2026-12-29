// site/pixel.html: draw a pixel recipe and play it, or turn a 3D thing of the kit into a
// sheet seen from 4 or 8 ways. Everything runs on the person's own device.
import { makeTurnSheet } from "./turn-sheet.js";
import { parseAIAnswer } from "./ai-handoff.js";
import { kitUrl } from "./kit-paths.js";

let makeSheet;

const byId = (id) => document.getElementById(id);
const links = new Map(); // link id -> object URL
let recipe = null;
let drawn = null; // the pixel sheet that plays
let turned = null; // the 3D sheet that plays
let templates = [];
let drawId = 0;
let turnId = 0;

function say(id, text, bad = false) {
  byId(id).textContent = text;
  byId(id).className = bad ? "status error" : "status";
}

function canvasOf({ rgba, width, height }) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer), width, height), 0, 0);
  return canvas;
}

function clearOffer(id) {
  if (links.has(id)) {
    URL.revokeObjectURL(links.get(id));
    links.delete(id);
  }
  const link = byId(id);
  link.removeAttribute("href");
  link.removeAttribute("download");
  link.setAttribute("aria-disabled", "true");
}

function offer(id, blob, file) {
  if (links.has(id)) URL.revokeObjectURL(links.get(id));
  links.set(id, URL.createObjectURL(blob));
  const link = byId(id);
  Object.assign(link, { href: links.get(id), download: file });
  link.removeAttribute("aria-disabled");
}

function offerSheet(prefix, sheet, name, isCurrent = () => true) {
  const canvas = canvasOf(sheet);
  canvas.toBlob((blob) => { if (isCurrent() && blob) offer(`${prefix}-png`, blob, `${name}.png`); }, "image/png");
  offer(`${prefix}-json`, new Blob([`${JSON.stringify(sheet.meta, null, 1)}\n`], { type: "application/json" }), `${name}.json`);
  return canvas;
}

/** All rows side by side, each playing at its own speed, on whole pixels. */
function play(view, playing, time) {
  const { meta, canvas } = playing;
  const [w, h] = meta.cell;
  const columns = meta.tile ? 3 : Math.min(4, meta.rows.length);
  const rows = meta.tile ? 3 : Math.ceil(meta.rows.length / columns);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const wide = Math.round(view.clientWidth * dpr);
  const scale = Math.max(1, Math.floor(Math.min(wide / (w * columns), (320 * dpr) / (h * rows))));
  if (view.width !== wide || view.height !== h * rows * scale) Object.assign(view, { width: wide, height: h * rows * scale });
  const ctx = view.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, view.width, view.height);
  const left = Math.floor((wide - w * columns * scale) / 2);
  for (let i = 0; i < (meta.tile ? 9 : meta.rows.length); i += 1) {
    const row = meta.rows[meta.tile ? 0 : i];
    const frame = Math.floor((time / 1000) * row.fps) % row.frames;
    ctx.drawImage(canvas, frame * w, row.y, w, h, left + (i % columns) * w * scale, Math.floor(i / columns) * h * scale, w * scale, h * scale);
  }
}

function clearDraw() {
  drawn = null;
  const view = byId("draw-view");
  view.hidden = true;
  try {
    const ctx = view.getContext("2d");
    ctx.clearRect(0, 0, view.width || 0, view.height || 0);
  } catch { /* canvas is already hidden */ }
  clearOffer("draw-png");
  clearOffer("draw-json");
}

function draw(next) {
  const id = ++drawId;
  if (!next || typeof next !== "object" || Array.isArray(next)) {
    clearDraw();
    say("draw-status", "I could not read that as a pixel recipe. Paste the whole answer of your AI.", true);
    return false;
  }
  try {
    const sheet = makeSheet(next);
    if (sheet.problems.length) {
      clearDraw();
      say("draw-status", sheet.problems.join("\n"), true);
      return false;
    }
    const canvas = offerSheet("draw", sheet, next.name, () => id === drawId);
    recipe = next;
    drawn = { meta: sheet.meta, canvas };
    byId("draw-view").hidden = false;
    say("draw-status", [`${sheet.width} x ${sheet.height} px, ${sheet.meta.rows.length} ${sheet.meta.rows.length === 1 ? "row" : "rows"}.`, ...sheet.warnings].join("\n"));
    return true;
  } catch (err) {
    clearDraw();
    say("draw-status", err && err.message ? String(err.message) : "The picture could not be drawn. Check the recipe and try again.", true);
    return false;
  }
}

function clearTurn() {
  turned = null;
  const view = byId("turn-view");
  view.hidden = true;
  try {
    const ctx = view.getContext("2d");
    ctx.clearRect(0, 0, view.width || 0, view.height || 0);
  } catch { /* canvas is already hidden */ }
  clearOffer("turn-png");
  clearOffer("turn-json");
}

function turn() {
  const thing = templates.find((t) => t.name === byId("thing").value);
  if (!thing) return;
  const id = ++turnId;
  say("turn-status", "Drawing...");
  setTimeout(() => { // let the words show before the drawing starts
    if (id !== turnId) return;
    try {
      const sheet = makeTurnSheet(thing.recipe, { directions: Number(byId("directions").value), scale: Number(byId("scale").value), shadow: byId("shadow").checked });
      if (sheet.problems.length) {
        clearTurn();
        say("turn-status", sheet.problems[0], true);
        return;
      }
      // The PNG is made a moment after the click: only the newest turn may post its download.
      turned = { meta: sheet.meta, canvas: offerSheet("turn", sheet, `${thing.name}_${byId("directions").value}way`, () => id === turnId) };
      byId("turn-view").hidden = false;
      say("turn-status", `${sheet.width} x ${sheet.height} px, one cell is ${sheet.meta.cell.join(" x ")}.`);
    } catch (err) {
      clearTurn();
      say("turn-status", err && err.message ? String(err.message) : "The turn sheet could not be drawn.", true);
    }
  }, 30);
}

byId("copy").addEventListener("click", async () => {
  try {
    const guide = await (await fetch(await kitUrl("./pixel/GUIDE.md"))).text();
    const text = `${guide}\nMy picture now:\n${JSON.stringify(recipe)}\n\nMake: ${byId("wish").value.trim() || "(say what you want here)"}`;
    try {
      await navigator.clipboard.writeText(text);
      say("draw-status", "Copied. Paste it into your AI, then paste the answer below.");
    } catch {
      byId("answer").value = text;
      say("draw-status", "Your browser did not let me copy. The text is in the box below: copy it from there.");
    }
  } catch (err) {
    say("draw-status", `The guide could not be loaded: ${err.message}`, true);
  }
});

byId("use").addEventListener("click", () => {
  const result = parseAIAnswer(byId("answer").value);
  if (!result.ok) {
    drawId += 1;
    clearDraw();
    if (result.reason === "instruction") {
      say("draw-status", result.message, true);
    } else {
      say("draw-status", "I could not read that as a pixel recipe. Paste the whole answer of your AI.", true);
    }
    return;
  }
  draw(result.recipe);
});
for (const id of ["thing", "directions", "scale", "shadow"]) byId(id).addEventListener("change", turn);

function tick(time) {
  if (drawn) play(byId("draw-view"), drawn, time);
  if (turned) play(byId("turn-view"), turned, time);
  requestAnimationFrame(tick);
}

async function start() {
  ({ makeSheet } = await import(await kitUrl("./pixel/sheet.mjs")));
  const guide = await (await fetch(await kitUrl("./pixel/GUIDE.md"))).text();
  draw(JSON.parse(/```json\n([\s\S]*?)```/.exec(guide)[1]));
  requestAnimationFrame(tick);
  const index = await (await fetch(await kitUrl("./templates/index.json"))).json();
  templates = await Promise.all(index.templates.map(async (t) => ({ name: t.name, title: t.title, recipe: await (await fetch(await kitUrl(`./templates/${t.recipe}`))).json() })));
  for (const t of templates) byId("thing").append(new Option(t.title, t.name));
  byId("thing").value = "cart";
  turn();
}
start().catch((err) => {
  clearDraw();
  say("draw-status", `The pixel page did not load: ${err.message}`, true);
});
