/** A small farm that turns and that you can walk around: every thing from its own strip, placed by art/farm.json. */
import { dayTint, drawLit, drawShadow, newScreen } from "./lit.js";
import { START, pathTo, solidsOf, stepTo, stepWalk } from "./farm-walk.js";
import { placed as placedAt, unplaced } from "./myfarm-store.js";

const byId = (id) => document.getElementById(id);
const canvas = byId("view");
const ctx = canvas.getContext("2d");
const status = byId("status");
const params = new URLSearchParams(window.location.search);
const still = params.has("turn") || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const PITCH = 0.62;
const STEPS = 128;
const ROBOT = "courier_bot";
const TAP = 8; // a finger that moves less than this taps, it does not turn the farm
const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
let turn = (Number(params.get("turn") ?? 20) * Math.PI) / 180;
let spinning = !still;
let dragged = null;
let moved = 0; // how far this finger has moved
let robot = { ...START, path: [] };
let walking = false;
let closer = false;
let solids = [];
let look = { cx: 0, cy: 0, scale: 1, dpr: 1 }; // how the last picture was drawn, to find what a tap means
const held = new Set();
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
  // The robot is older than the farm: it stands at the farm's camera angle here.
  if (name === ROBOT) Object.assign(meta, { squash: PITCH, spacing: 0.86, light: `${ROBOT}_strip_light.png` });
  kinds[name] = { meta, img: await loadImage(`./art/${name}_strip.png`), light: await loadImage(`./art/${meta.light}`) };
}

/** A point of the farm on the screen, in farm units from its middle. */
const placed = (x, y) => placedAt(x, y, turn);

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
  if (thing.thing === ROBOT) return walking ? Math.floor(seconds * 8) % meta.frames : 0;
  if (thing.state) return meta.states[thing.state];
  return meta.clips ? Math.floor(seconds * meta.fps) % meta.frames : 0;
}

/** The robot as one more thing of the farm. Its face is on the near side, so it looks along its way. */
const robotThing = () => ({ thing: ROBOT, x: robot.x, y: robot.y, turn: (robot.heading * 180) / Math.PI - 90 });

/** Walking to a spot or by keys. The farm stands still while you walk. */
function walk(passed) {
  const want = [...held].reduce(([x, y], key) => [x + KEYS[key][0], y + KEYS[key][1]], [0, 0]);
  const before = robot;
  if (want[0] || want[1]) robot = { path: [], ...stepWalk(robot, want, turn, passed, solids) };
  else if (robot.path.length) robot = stepTo(robot, passed, solids);
  walking = robot.x !== before.x || robot.y !== before.y;
  canvas.dataset.robot = `${robot.x.toFixed(1)},${robot.y.toFixed(1)}`;
}

function setSpin(on) {
  spinning = on;
  byId("spin").setAttribute("aria-pressed", String(on));
}

function draw(scene) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const [w, h] = [Math.round(canvas.clientWidth * dpr), Math.round(canvas.clientHeight * dpr)];
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  const across = Math.hypot(...scene.size);
  const whole = Math.max(0.5, Math.floor(Math.min(w / (across * 0.86), h / (across * PITCH + 40)) * 4) / 4);
  const scale = closer ? whole * 2 : whole;
  const [rx, ry] = closer ? placed(robot.x, robot.y) : [0, 0];
  const [cx, cy] = [Math.round(w / 2 - rx * scale), Math.round(h / 2 + 14 * scale - ry * scale)];
  look = { cx, cy, scale, dpr };
  const tint = dayTint(Number(byId("hour").value));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = `rgb(${[143, 190, 205].map((v, c) => Math.round(v * tint[c])).join()})`;
  ctx.fillRect(0, 0, w, h);
  drawGround(scene, cx, cy, scale, tint);
  newScreen();
  const spots = [...scene.things, robotThing()].map((thing) => ({ thing, at: placed(thing.x, thing.y) })).sort((a, b) => a.at[1] - b.at[1]);
  for (const paint of [drawShadow, drawLit]) {
    for (const { thing, at } of spots) {
      const { img, light, meta } = kinds[thing.thing];
      paint(ctx, img, light, meta, cx + Math.round(at[0] * scale), cy + Math.round(at[1] * scale),
        turn + (thing.turn * Math.PI) / 180, scale, { frame: frameOf(thing, meta), tint, steps: STEPS, shadow: false });
    }
  }
}

canvas.addEventListener("pointerdown", (e) => { dragged = e.clientX; moved = 0; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener("pointermove", (e) => {
  if (dragged === null) return;
  moved += Math.hypot(e.movementX, e.movementY);
  if (moved < TAP) return;
  turn += (e.clientX - dragged) * 0.008;
  dragged = e.clientX;
});
canvas.addEventListener("pointerup", (e) => {
  if (dragged !== null && moved < TAP) {
    const box = canvas.getBoundingClientRect();
    const [x, y] = unplaced(((e.clientX - box.left) * look.dpr - look.cx) / look.scale, ((e.clientY - box.top) * look.dpr - look.cy) / look.scale, turn);
    setSpin(false);
    robot = { ...robot, path: pathTo(robot, { x, y }, solids) };
  }
  dragged = null;
});
canvas.addEventListener("pointercancel", () => { dragged = null; });
window.addEventListener("keydown", (e) => {
  if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
  e.preventDefault(); // the page would scroll
  held.add(e.code);
  setSpin(false);
});
window.addEventListener("keyup", (e) => held.delete(e.code));
window.addEventListener("blur", () => held.clear());
byId("spin").addEventListener("click", () => setSpin(!spinning));
function setCloser(on) {
  closer = on;
  byId("closer").setAttribute("aria-pressed", String(on));
}
byId("closer").addEventListener("click", () => setCloser(!closer));

async function start() {
  const scene = await (await fetch("./art/farm.json")).json();
  await Promise.all([...new Set([ROBOT, ...scene.things.map((t) => t.thing)])].map(loadKind));
  solids = solidsOf(scene.things, Object.fromEntries(Object.entries(kinds).map(([name, kind]) => [name, kind.meta])));
  if (params.has("hour")) byId("hour").value = params.get("hour");
  setSpin(spinning);
  setCloser(canvas.clientWidth < 600); // on a phone the whole farm is too small to walk in
  status.textContent = `${scene.things.length} things. Tap the grass and the robot walks there, or use the arrow keys. Drag to turn the farm.`;
  const tick = (now) => {
    const passed = Math.min(0.05, (now - last) / 1000);
    last = now;
    seconds += passed;
    if (spinning && dragged === null) turn += passed * 0.25;
    walk(passed);
    draw(scene);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
start().catch((err) => { status.textContent = `The farm did not load: ${err.message}`; });
