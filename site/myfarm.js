// site/myfarm.html: tap the grass to place things, tap a thing to move, turn or remove it.
import { dayTint, drawLit, drawShadow, newScreen } from "./lit.js";
import { STORAGE_KEY, LIMIT, HALF, makeThing, readFarm, placed, unplaced, nearestFreeSpot } from "./myfarm-store.js";

const byId = (id) => document.getElementById(id);
const canvas = byId("view");
const ctx = canvas.getContext("2d");
const TURN = (20 * Math.PI) / 180;
const kinds = {};
let farm = [], chosen = null, view = { cx: 0, cy: 0, scale: 1 };

const say = (text) => { byId("status").textContent = text; };
const nice = (name) => name.replaceAll("_", " ");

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

function save(text) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(farm)); say(`${text} Saved on this device.`); }
  catch { say(`${text} This browser will not save it.`); }
}

function choose(thing) {
  chosen = thing;
  for (const id of ["turn", "remove"]) byId(id).disabled = !chosen;
}

const screenOf = (thing) => {
  const [x, y] = placed(thing.x, thing.y, TURN);
  return [view.cx + x * view.scale, view.cy + y * view.scale];
};

function draw() {
  requestAnimationFrame(draw);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const [w, h] = [Math.round(canvas.clientWidth * dpr), Math.round(canvas.clientHeight * dpr)];
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  view = { cx: w / 2, cy: h / 2 + 8 * dpr, scale: Math.min(w / 415, h / 260) };
  const tint = dayTint(12);
  ctx.fillStyle = "#8fbecd";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#83ab57";
  ctx.beginPath();
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const [sx, sy] = screenOf({ x: x * (HALF[0] + 12), y: y * (HALF[1] + 12) });
    ctx.lineTo(sx, sy);
  }
  ctx.fill();
  if (chosen) {
    const [x, y] = screenOf(chosen);
    ctx.strokeStyle = "#fff4b0";
    ctx.lineWidth = 3 * dpr;
    ctx.beginPath();
    ctx.ellipse(x, y, 22 * view.scale, 14 * view.scale, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  newScreen();
  const order = [...farm].sort((a, b) => screenOf(a)[1] - screenOf(b)[1]);
  for (const paint of [drawShadow, drawLit]) {
    for (const thing of order) {
      const { img, light, meta } = kinds[thing.thing];
      const [x, y] = screenOf(thing);
      paint(ctx, img, light, meta, Math.round(x), Math.round(y), TURN + (thing.turn * Math.PI) / 180, view.scale,
        { frame: 0, tint, steps: 32, shadow: false });
    }
  }
}

function tap(event) {
  const box = canvas.getBoundingClientRect();
  const k = canvas.width / box.width;
  const [px, py] = [(event.clientX - box.left) * k, (event.clientY - box.top) * k];
  const hit = farm.map((thing) => {
    const [x, y] = screenOf(thing);
    return { thing, far: Math.hypot(px - x, py - (y - 8 * view.scale)) };
  }).filter((t) => t.far < 20 * view.scale).sort((a, b) => a.far - b.far)[0];
  if (hit) {
    choose(hit.thing === chosen ? null : hit.thing);
    say(chosen ? `${nice(chosen.thing)} chosen. Tap the grass to move it.` : "Tap the grass to place.");
    return;
  }
  const spot = unplaced((px - view.cx) / view.scale, (py - view.cy) / view.scale, TURN);
  if (chosen) {
    Object.assign(chosen, makeThing(chosen.thing, ...spot, chosen.turn));
    save(`Moved the ${nice(chosen.thing)}.`);
    choose(null);
  } else if (farm.length >= LIMIT) {
    say(`The farm is full (${LIMIT} things). Remove one first.`);
  } else {
    farm.push(makeThing(byId("thing").value, ...spot));
    save(`${farm.length} on the farm.`);
  }
}

/** The same without a finger: N the next thing, arrows move the chosen one, Escape lets go. */
function press(event) {
  const by = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[event.key];
  if (event.key.toLowerCase() === "n" && farm.length && !event.ctrlKey && !event.metaKey) {
    choose(farm[(farm.indexOf(chosen) + 1) % farm.length]);
    say(`${nice(chosen.thing)} chosen. The arrow keys move it.`);
  } else if (event.key === "Escape" && chosen) { choose(null); say("Nothing chosen."); }
  else if (by && chosen) {
    const [x, y] = placed(chosen.x, chosen.y, TURN), spot = unplaced(x + by[0], y + by[1], TURN);
    Object.assign(chosen, makeThing(chosen.thing, ...spot, chosen.turn));
    save(`Moved the ${nice(chosen.thing)}.`);
  } else return;
  event.preventDefault();
}

async function start() {
  const scene = await (await fetch("./art/farm.json")).json();
  const names = [...new Set(scene.things.map((t) => t.thing))];
  await Promise.all(names.map(loadKind));
  byId("thing").append(...names.map((name) => new Option(nice(name), name)));
  let stored = null;
  try { stored = localStorage.getItem(STORAGE_KEY); } catch { /* private mode: fine */ }
  farm = readFarm(stored, names);
  canvas.addEventListener("click", tap);
  canvas.addEventListener("keydown", press);
  byId("add").addEventListener("click", () => {
    if (farm.length >= LIMIT) { say(`The farm is full (${LIMIT} things). Remove one first.`); return; }
    const spot = nearestFreeSpot(farm);
    if (!spot) { say("No free spot left. Remove one first."); return; }
    farm.push(makeThing(byId("thing").value, ...spot));
    choose(farm.at(-1));
    save("Added at the nearest free spot.");
  });
  byId("turn").addEventListener("click", () => {
    if (!chosen) return;
    Object.assign(chosen, makeThing(chosen.thing, chosen.x, chosen.y, chosen.turn + 45));
    save("Turned.");
  });
  byId("remove").addEventListener("click", () => {
    if (!chosen) return;
    farm = farm.filter((t) => t !== chosen);
    choose(null);
    save("Removed.");
  });
  say(farm.length ? `${farm.length} things on your farm.` : "Your farm is empty. Tap the grass to place something.");
  requestAnimationFrame(draw);
}
start().catch((err) => say(`The farm did not load: ${err.message}`));
