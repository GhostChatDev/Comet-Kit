/** A small farm that turns: every thing from its own strip, placed by art/farm.json. */
import { dayTint, drawLit, drawShadow, newScreen } from "./lit.js";

const byId = (id) => document.getElementById(id);
const canvas = byId("view");
const ctx = canvas.getContext("2d");
const status = byId("status");
const params = new URLSearchParams(window.location.search);
const still = params.has("turn") || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const PITCH = 0.62;
const STEPS = 128;
let turn = (Number(params.get("turn") ?? 20) * Math.PI) / 180;
let spinning = !still;
let dragged = null;
let last = performance.now();
let seconds = 0;
const kinds = {};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`could not load ${src}`));
    img.src = src;
  });
}

async function loadKind(name) {
  const meta = await (await fetch(`./art/${name}_strip.json`)).json();
  kinds[name] = { meta, img: await loadImage(`./art/${name}_strip.png`), light: await loadImage(`./art/${meta.light}`) };
}

/** A point of the farm on the screen, in farm units from its middle. */
function placed(x, y) {
  return [x * Math.cos(turn) - y * Math.sin(turn), (x * Math.sin(turn) + y * Math.cos(turn)) * PITCH];
}

function drawGround(scene, cx, cy, scale, tint) {
  for (const { colour, box: [x, y, w, h], z = 0 } of scene.ground) {
    const rgb = [1, 3, 5].map((i, c) => Math.round(parseInt(colour.slice(i, i + 2), 16) * tint[c]));
    ctx.fillStyle = `rgb(${rgb.join()})`;
    ctx.beginPath();
    for (const [px, py] of [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) {
      const [sx, sy] = placed(px, py);
      ctx.lineTo(cx + sx * scale, cy + (sy - z) * scale);
    }
    ctx.fill();
  }
}

function frameOf(thing, meta) {
  if (thing.state) return meta.states[thing.state];
  return meta.clips ? Math.floor(seconds * meta.fps) % meta.frames : 0;
}

function draw(scene) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const [w, h] = [Math.round(canvas.clientWidth * dpr), Math.round(canvas.clientHeight * dpr)];
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  const across = Math.hypot(...scene.size);
  const scale = Math.max(0.5, Math.floor(Math.min(w / (across * 0.86), h / (across * PITCH + 40)) * 4) / 4);
  const [cx, cy] = [Math.round(w / 2), Math.round(h / 2 + 14 * scale)];
  const tint = dayTint(Number(byId("hour").value));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = `rgb(${[143, 190, 205].map((v, c) => Math.round(v * tint[c])).join()})`;
  ctx.fillRect(0, 0, w, h);
  drawGround(scene, cx, cy, scale, tint);
  newScreen();
  const spots = scene.things.map((thing) => ({ thing, at: placed(thing.x, thing.y) })).sort((a, b) => a.at[1] - b.at[1]);
  for (const paint of [drawShadow, drawLit]) {
    for (const { thing, at } of spots) {
      const { img, light, meta } = kinds[thing.thing];
      paint(ctx, img, light, meta, cx + Math.round(at[0] * scale), cy + Math.round(at[1] * scale),
        turn + (thing.turn * Math.PI) / 180, scale, { frame: frameOf(thing, meta), tint, steps: STEPS, shadow: false });
    }
  }
}

canvas.addEventListener("pointerdown", (e) => { dragged = e.clientX; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener("pointermove", (e) => {
  if (dragged === null) return;
  turn += (e.clientX - dragged) * 0.008;
  dragged = e.clientX;
});
for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, () => { dragged = null; });
byId("spin").addEventListener("click", () => {
  spinning = !spinning;
  byId("spin").setAttribute("aria-pressed", String(spinning));
});

async function start() {
  const scene = await (await fetch("./art/farm.json")).json();
  await Promise.all([...new Set(scene.things.map((t) => t.thing))].map(loadKind));
  if (params.has("hour")) byId("hour").value = params.get("hour");
  byId("spin").setAttribute("aria-pressed", String(spinning));
  status.textContent = `${scene.things.length} things. Drag to turn the farm.`;
  const tick = (now) => {
    const passed = Math.min(0.05, (now - last) / 1000);
    last = now;
    seconds += passed;
    if (spinning && dragged === null) turn += passed * 0.25;
    draw(scene);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
start().catch((err) => { status.textContent = `The farm did not load: ${err.message}`; });
