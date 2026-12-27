// site/pixel.html: draw a pixel recipe and play it, or turn a 3D thing of the kit into a
// sheet seen from 4 or 8 ways. Everything runs on the person's own device.
import { makeSheet } from "./pixel/sheet.mjs";
import { makeTurnSheet } from "./turn-sheet.js";

const byId = (id) => document.getElementById(id);
const links = new Map(); // link id -> object URL
let recipe = null;
let drawn = null; // the pixel sheet that plays
let turned = null; // the 3D sheet that plays
let templates = [];

function say(id, text, bad = false) {
  byId(id).textContent = text;
  byId(id).className = bad ? "status error" : "status";
}

function canvasOf({ rgba, width, height }) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer), width, height), 0, 0);
  return canvas;
}

function offer(id, blob, file) {
  if (links.has(id)) URL.revokeObjectURL(links.get(id));
  links.set(id, URL.createObjectURL(blob));
  Object.assign(byId(id), { href: links.get(id), download: file });
}

function offerSheet(prefix, sheet, name) {
  const canvas = canvasOf(sheet);
  canvas.toBlob((blob) => offer(`${prefix}-png`, blob, `${name}.png`), "image/png");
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

function draw(next) {
  const sheet = makeSheet(next);
  if (sheet.problems.length) {
    say("draw-status", sheet.problems.join("\n"), true);
    return;
  }
  recipe = next;
  drawn = { meta: sheet.meta, canvas: offerSheet("draw", sheet, next.name) };
  say("draw-status", [`${sheet.width} x ${sheet.height} px, ${sheet.meta.rows.length} ${sheet.meta.rows.length === 1 ? "row" : "rows"}.`, ...sheet.warnings].join("\n"));
}

function turn() {
  const thing = templates.find((t) => t.name === byId("thing").value);
  if (!thing) return;
  say("turn-status", "Drawing...");
  setTimeout(() => { // let the words show before the drawing starts
    const sheet = makeTurnSheet(thing.recipe, { directions: Number(byId("directions").value), scale: Number(byId("scale").value), shadow: byId("shadow").checked });
    if (sheet.problems.length) {
      say("turn-status", sheet.problems[0], true);
      return;
    }
    turned = { meta: sheet.meta, canvas: offerSheet("turn", sheet, `${thing.name}_${byId("directions").value}way`) };
    say("turn-status", `${sheet.width} x ${sheet.height} px, one cell is ${sheet.meta.cell.join(" x ")}.`);
  }, 30);
}

byId("copy").addEventListener("click", async () => {
  const guide = await (await fetch("./pixel/GUIDE.md")).text();
  const text = `${guide}\nMy picture now:\n${JSON.stringify(recipe)}\n\nMake: ${byId("wish").value.trim() || "(say what you want here)"}`;
  try {
    await navigator.clipboard.writeText(text);
    say("draw-status", "Copied. Paste it into your AI, then paste the answer below.");
  } catch {
    byId("answer").value = text;
    say("draw-status", "Your browser did not let me copy. The text is in the box below: copy it from there.");
  }
});

byId("use").addEventListener("click", () => {
  const text = byId("answer").value;
  try {
    draw(JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)));
  } catch {
    say("draw-status", "I could not read that as a pixel recipe. Paste the whole answer of your AI.", true);
  }
});
for (const id of ["thing", "directions", "scale", "shadow"]) byId(id).addEventListener("change", turn);

function tick(time) {
  if (drawn) play(byId("draw-view"), drawn, time);
  if (turned) play(byId("turn-view"), turned, time);
  requestAnimationFrame(tick);
}

async function start() {
  const guide = await (await fetch("./pixel/GUIDE.md")).text();
  draw(JSON.parse(/```json\n([\s\S]*?)```/.exec(guide)[1]));
  requestAnimationFrame(tick);
  const index = await (await fetch("./templates/index.json")).json();
  templates = await Promise.all(index.templates.map(async (t) => ({ name: t.name, title: t.title, recipe: await (await fetch(`./templates/${t.recipe}`)).json() })));
  for (const t of templates) byId("thing").append(new Option(t.title, t.name));
  byId("thing").value = "cart";
  turn();
}
start().catch((err) => say("draw-status", `The pixel page did not load: ${err.message}`, true));
