/** The gallery: a picture of every thing in gallery.json. A tap shows it turning. */
import { drawLit } from "./lit.js";
import { draw, fitScale } from "./stack.js";
import { THING_SOUNDS } from "./thing-sounds.js";
import { exportRecipe } from "./recipe-export.js";

const byId = (id) => document.getElementById(id);
const grid = byId("grid");
const search = byId("search");
const status = byId("status");
const box = byId("box");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const things = [];
let open = null;
let turn = -0.6;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`could not load ${src}`));
    img.src = src;
  });
}

/** The pixels of a strip as a canvas, which drawLit takes like a picture. */
function canvasOf({ rgba, width, height }) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer), width, height), 0, 0);
  return canvas;
}

/** A template with a picture and a recipe only: its strip is made the first time it is opened. */
async function makeStrip(thing) {
  if (thing.meta) return;
  const reply = await fetch(`./templates/${thing.recipe}`);
  if (!reply.ok) throw new Error(`could not load ${thing.name}`);
  const made = exportRecipe(await reply.json());
  Object.assign(thing, { img: canvasOf(made.strip), light: canvasOf(made.light), meta: made.meta });
}

async function loadThing(entry) {
  if (entry.picture?.startsWith("wishes/")) return { ...entry };
  const reply = await fetch(`./art/${entry.name}_strip.json`);
  if (!reply.ok) throw new Error(`could not load ${entry.name}`);
  const meta = await reply.json();
  const [img, light] = await Promise.all([
    loadImage(`./art/${entry.name}_strip.png`),
    meta.light ? loadImage(`./art/${meta.light}`) : null,
  ]);
  return { ...entry, meta, img, light };
}

/** Draw a thing in the middle of a canvas, as large as fits. */
function paint(canvas, thing, angle, frame = 0) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const [w, h] = [Math.round(canvas.clientWidth * dpr), Math.round(canvas.clientHeight * dpr)];
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  const ctx = canvas.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const { meta, img, light } = thing;
  const scale = fitScale(meta, w, h, 16);
  const y = Math.round(h / 2 + (meta.count * Number(meta.spacing ?? 1) * scale) / 2);
  if (light) drawLit(ctx, img, light, meta, Math.round(w / 2), y, angle, scale, { frame });
  else draw(ctx, img, meta, Math.round(w / 2), y, angle, scale, { frame });
}

function addCard(thing) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "card";
  const canvas = thing.meta ? document.createElement("canvas")
    : Object.assign(document.createElement("img"), { src: `./templates/${thing.picture}`, alt: "", loading: "lazy" });
  const title = document.createElement("strong");
  title.textContent = thing.title;
  const group = document.createElement("span");
  group.textContent = thing.group;
  card.append(canvas, title, group);
  card.addEventListener("click", () => show(thing));
  grid.append(card);
  thing.card = card;
  if (thing.meta) paint(canvas, thing, 0.4, thing.meta.states ? thing.meta.frames - 1 : 0); // a crop shows itself ripe
}

function link(id, href, name) {
  Object.assign(byId(id), { href, download: name });
}

async function show(thing) {
  await makeStrip(thing);
  if (box.open) return; // a double tap opens it once
  open = thing;
  const { meta, name } = thing;
  const recipe = meta.source?.recipe;
  byId("title").textContent = thing.title;
  const parts = recipe ? ` Parts you can change: ${[...new Set(recipe.parts.map((p) => p.name))].join(", ")}.` : "";
  byId("about").textContent = `${meta.slice_w} x ${meta.slice_h} x ${meta.count} voxels, ${meta.frames || 1} ${(meta.frames || 1) === 1 ? "frame" : "frames"}.${parts}`;
  byId("prompt").textContent = thing.prompt || "";
  byId("changes").textContent = thing.changes ? `Ways to change it: ${[...thing.changes, ...thing.variants.map((v) => v.say)].map((c) => `"${c}"`).join(", ")}.` : "";
  byId("prompt").hidden = byId("copy").hidden = !thing.prompt;
  byId("recipe").hidden = !recipe;
  byId("hear").hidden = !THING_SOUNDS[name];
  if (recipe) link("recipe", `data:application/json,${encodeURIComponent(JSON.stringify(recipe, null, 1))}`, `${name}.json`);
  const made = thing.img instanceof HTMLCanvasElement; // made here from its recipe: no file on the server
  link("png", made ? thing.img.toDataURL() : `./art/${name}_strip.png`, `${name}_strip.png`);
  link("json", made ? `data:application/json,${encodeURIComponent(JSON.stringify(meta))}` : `./art/${name}_strip.json`, `${name}_strip.json`);
  byId("light").hidden = !meta.light;
  if (meta.light) link("light", made ? thing.light.toDataURL() : `./art/${meta.light}`, meta.light);
  box.showModal();
  history.pushState({ open: name }, ""); // the Back button closes it
}

let last = performance.now();
function tick(now) {
  const passed = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (open && box.open) {
    if (!reducedMotion && dragged === null) turn += passed * 0.9;
    const frame = reducedMotion && !open.meta.states ? 0 : Math.floor((now / 1000) * Number(open.meta.fps || 6)) % Number(open.meta.frames || 1);
    paint(byId("view"), open, turn, frame);
  }
  requestAnimationFrame(tick);
}

let dragged = null;
byId("view").addEventListener("pointerdown", (e) => {
  dragged = e.clientX;
  e.target.setPointerCapture(e.pointerId);
});
byId("view").addEventListener("pointermove", (e) => {
  if (dragged === null) return;
  turn += (e.clientX - dragged) * 0.015;
  dragged = e.clientX;
});
for (const end of ["pointerup", "pointercancel"]) byId("view").addEventListener(end, () => { dragged = null; });

byId("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(open.prompt);
    byId("copy").textContent = "Copied";
  } catch {
    getSelection().selectAllChildren(byId("prompt")); // no clipboard here: select it instead
    byId("copy").textContent = "Selected, now copy it";
  }
  setTimeout(() => { byId("copy").textContent = "Copy prompt"; }, 2000);
});
byId("close").addEventListener("click", () => box.close());
// Closed by the button or Escape: take the step back out. Closed by Back: it is already gone.
box.addEventListener("close", () => { if (history.state?.open) history.back(); });
window.addEventListener("popstate", () => { if (box.open) box.close(); });

// The sound is made on the spot by math; the engine is only loaded when somebody asks for it.
byId("hear").addEventListener("click", async () => {
  const [{ render }, { TEMPLATES }] = await Promise.all([import("./audio/render.mjs"), import("./audio/templates.mjs")]);
  const made = render(TEMPLATES.find((t) => t.id === THING_SOUNDS[open.name]).recipe);
  if (!made.ok) return;
  const url = URL.createObjectURL(new Blob([made.wav], { type: "audio/wav" }));
  const sound = new Audio(url);
  sound.addEventListener("ended", () => URL.revokeObjectURL(url));
  byId("hear").dataset.seconds = String(made.duration);
  sound.play().catch(() => { byId("hear").textContent = "Tap again to hear it"; });
});

search.addEventListener("input", () => {
  const wanted = search.value.trim().toLowerCase();
  let shown = 0;
  for (const thing of things) {
    const hit = [thing.title, thing.group, ...thing.words].join(" ").toLowerCase().includes(wanted);
    thing.card.hidden = !hit;
    shown += hit ? 1 : 0;
  }
  status.textContent = shown ? `${shown} things` : "Nothing found. Try another word.";
});

async function start() {
  const [templates, wishes, samples] = await Promise.all(["./templates/index.json", "./templates/wishes/index.json", "./gallery.json"]
    .map(async (src) => (await fetch(src)).json()));
  things.push(...await Promise.all([...templates.templates, ...wishes.templates, ...samples.things].map(loadThing)));
  things.forEach(addCard);
  status.textContent = `${things.length} things`;
  requestAnimationFrame(tick);
}
start().catch((err) => {
  status.className = "status error";
  status.textContent = `The gallery did not load: ${err.message}`;
});
