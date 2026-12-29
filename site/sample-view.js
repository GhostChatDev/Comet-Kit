// The picture of the game sample: a plain gray test room and the two fighters. Canvas only.
import { FOE, MOVES, ROOM } from "./sample-moves.js";
import { phaseOf } from "./sample-rules.js";
import { warmUp } from "./sample-tween.js";

export const BODY = 34; // voxels in one hero body height
export const ROOM_WIDE = ROOM.right + ROOM.left; // body heights of floor the two can use
export const FLOOR = 0.86; // where the feet stand, as a part of the picture's height

const keyOf = ({ from, to, q }) => (q <= 0 ? from : q >= 1 ? to : `${from}>${to}:${q}`);

/**
 * Both fighters' pictures, made by sample-worker.js. ready resolves when every key pose is there;
 * the in-between ones follow in the background. get() never waits: a missing one is asked for
 * and the nearest key pose stands in.
 */
export function fighterPictures(words, bases, scale) {
  const worker = new Worker(new URL("./sample-worker.js", import.meta.url), { type: "module" });
  const made = { hero: new Map(), foe: new Map() }, asked = new Set();
  const stats = { warm: false, each: 0, count: 0, late: 0 }; // warm: every planned picture is made
  const plan = { hero: warmUp("hero"), foe: warmUp("foe") };
  let waiting = plan.hero.keys.length + plan.foe.keys.length, done;
  const total = waiting + plan.hero.between.length + plan.foe.between.length;
  const ready = new Promise((resolve) => { done = resolve; });
  const ask = (side, from, to, q, urgent = false) => {
    const key = keyOf({ from, to, q });
    if (asked.has(`${side} ${key}`) && !urgent) return;
    asked.add(`${side} ${key}`);
    worker.postMessage({ key, side, from, to, q, urgent });
  };
  worker.onmessage = ({ data }) => {
    if (data.idle) { Object.assign(stats, { each: data.each, count: data.made }); return; }
    const canvas = Object.assign(document.createElement("canvas"), { width: data.width, height: data.height });
    canvas.getContext("2d").putImageData(new ImageData(data.data, data.width, data.height), 0, 0);
    made[data.side].set(data.key, { canvas, footX: data.footX, footY: data.footY });
    stats.warm ||= made.hero.size + made.foe.size >= total;
    if (!data.key.includes(">") && !(waiting -= 1)) done();
  };
  worker.postMessage({ words, scale });
  for (const side of ["hero", "foe"]) for (const pose of plan[side].keys) ask(side, pose, pose, 1);
  for (const side of ["hero", "foe"]) for (const [from, to, q] of plan[side].between) ask(side, from, to, q);
  const colours = (base) => [base.palette.main, base.palette.metal, base.palette.cape];
  return {
    ready, stats, scale,
    colours: { hero: colours(bases.hero), foe: colours(bases.foe) },
    get(side, shown) {
      const found = made[side].get(keyOf(shown));
      if (found) return found;
      stats.late += 1;
      if (!asked.has(`${side} late ${keyOf(shown)}`)) {
        asked.add(`${side} late ${keyOf(shown)}`);
        ask(side, shown.from, shown.to, shown.q, true);
      }
      return made[side].get(shown.q >= 0.5 ? shown.to : shown.from);
    },
    close: () => worker.terminate(),
  };
}

/** A camera's view of the room: at(x, height) in body heights gives a spot on the canvas. */
export function lens(canvas, cam) {
  const left = cam.mid - canvas.width / cam.body / 2;
  return (x, height = 0) => ({ x: (x - left) * cam.body, y: canvas.height * FLOOR - height * cam.body, body: cam.body });
}

export function drawRoom(ctx, at) {
  const { width, height } = ctx.canvas, floor = height * FLOOR;
  ctx.fillStyle = "#a9adb0";
  ctx.fillRect(0, 0, width, floor);
  ctx.fillStyle = "#7f8387";
  ctx.fillRect(0, floor, width, height - floor);
  ctx.fillStyle = "#6b6f73";
  ctx.fillRect(0, floor, width, Math.max(2, height * 0.008));
  const { x: zero, body } = at(0);
  for (let x = (((zero + body / 2) % body) + body) % body - body; x < width; x += body) {
    ctx.fillRect(Math.round(x), floor + height * 0.05, body * 0.2, Math.max(2, height * 0.008));
  }
}

/**
 * Where a beaten fighter lies, turned about its feet: the feet move toward the other one so the
 * body stays in the room. facing is 1 or -1. Returns the feet's x in body heights.
 */
export function lyingAt(x, facing) {
  const long = 1.15; // body heights from the feet to the top of any hat
  const feet = x + facing * long / 2;
  return facing > 0 ? Math.max(long, Math.min(ROOM_WIDE, feet)) : Math.max(0, Math.min(ROOM_WIDE - long, feet));
}

/** A fighter at its place. `push` moves and squashes it for a moment (see sample-fx.js). */
export function drawFighter(ctx, at, picture, x, { down = 0, push = null, scale }) {
  const feet = at(down ? lyingAt(x, -down) : x, down ? 0.14 : 0), grow = feet.body / (BODY * scale);
  const middle = at(x);
  ctx.fillStyle = "rgba(0,0,0,.18)";
  ctx.beginPath();
  ctx.ellipse(middle.x, middle.y, feet.body * (down ? 0.6 : 0.22), feet.body * 0.045, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(feet.x + (push?.dx ?? 0) * feet.body), feet.y);
  if (down) ctx.rotate(down * Math.PI / 2);
  ctx.scale(grow * (1 + (push?.squash ?? 0)), grow * (1 - (push?.squash ?? 0)));
  ctx.drawImage(picture.canvas, -picture.footX, -picture.footY);
  ctx.restore();
}

/** A bar over a fighter's head: how much of `part` (0 to 1) is there. */
function bar(ctx, spot, part, colour) {
  const wide = spot.body * 0.6, tall = spot.body * 0.07, edge = Math.max(2, spot.body * 0.012);
  ctx.fillStyle = "#22282a";
  ctx.fillRect(spot.x - wide / 2 - edge, spot.y - tall - edge, wide + 2 * edge, tall + 2 * edge);
  ctx.fillStyle = colour;
  ctx.fillRect(spot.x - wide / 2, spot.y - tall, wide * Math.max(0, Math.min(1, part)), tall);
}

/** While the foe winds up, a yellow bar fills until the swing; while it reels, a green one empties. */
export function drawSigns(ctx, at, foe) {
  if (phaseOf(foe) === "windup") bar(ctx, at(foe.x, 1.2), (foe.t + 1) / MOVES.swing.windup, "#ffd257");
  if (foe.act === "reel") bar(ctx, at(foe.x, 1.2), 1 - foe.t / FOE.reel, "#62d4c8");
}
