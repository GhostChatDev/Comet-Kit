// Walking on the small farm: where the robot can go, and the way there. Pure: no page needed.
import { HALF, PITCH } from "./myfarm-store.js";

export const START = { x: -4, y: 24, heading: Math.PI / 2 };
const SPEED = 46; // farm units a second
const RADIUS = 3.5; // the robot's feet
const CELL = 4; // the grid for finding a way
const COLS = Math.floor((HALF[0] * 2) / CELL) + 1;
const ROWS = Math.floor((HALF[1] * 2) / CELL) + 1;
const SOFT = new Set(["wheat", "carrot", "pumpkin"]); // you can walk through a crop
const FOOT = { tree: [4, 4], windmill: [13, 13] }; // half sizes at the ground, where a thing is wider above

/** The things you can not walk through, as turned boxes. */
export function solidsOf(things, metas) {
  return things.filter((t) => !SOFT.has(t.thing)).map((t) => {
    const [w, h] = FOOT[t.thing] ?? [metas[t.thing].slice_w * 0.46, metas[t.thing].slice_h * 0.46];
    const turn = (t.turn * Math.PI) / 180;
    return { x: t.x, y: t.y, w, h, cos: Math.cos(turn), sin: Math.sin(turn) };
  });
}

/** Do the feet at this spot touch a thing? */
export function hits(x, y, solids) {
  return solids.some((s) => {
    const [dx, dy] = [x - s.x, y - s.y];
    const ax = Math.max(0, Math.abs(dx * s.cos + dy * s.sin) - s.w);
    const ay = Math.max(0, Math.abs(dy * s.cos - dx * s.sin) - s.h);
    return ax * ax + ay * ay < RADIUS * RADIUS;
  });
}

const onGrass = (v, half) => Math.max(-half, Math.min(half, v));

/** One step by keys: `want` is the way on the screen, [right, down]. It slides along what is in the way. */
export function stepWalk(robot, want, turn, seconds, solids) {
  const [sx, sy] = [want[0], want[1] / PITCH];
  let [dx, dy] = [sx * Math.cos(turn) + sy * Math.sin(turn), sy * Math.cos(turn) - sx * Math.sin(turn)];
  const long = Math.hypot(dx, dy);
  if (long < 1e-6) return robot;
  [dx, dy] = [(dx / long) * SPEED * seconds, (dy / long) * SPEED * seconds];
  for (const [mx, my] of [[dx, dy], [dx, 0], [0, dy]]) {
    const [x, y] = [onGrass(robot.x + mx, HALF[0]), onGrass(robot.y + my, HALF[1])];
    if (!hits(x, y, solids)) return { ...robot, x, y, heading: Math.atan2(dy, dx), path: [] };
  }
  return { ...robot, heading: Math.atan2(dy, dx), path: [] };
}

/** One step along the found way. */
export function stepTo(robot, seconds, solids) {
  let left = SPEED * seconds;
  let { x, y, heading } = robot;
  const path = robot.path.slice();
  while (left > 0 && path.length) {
    const [dx, dy] = [path[0].x - x, path[0].y - y];
    const far = Math.hypot(dx, dy);
    if (far > 1e-6) heading = Math.atan2(dy, dx);
    if (far <= left) { [x, y] = [path[0].x, path[0].y]; left -= far; path.shift(); continue; }
    [x, y, left] = [x + (dx / far) * left, y + (dy / far) * left, 0];
  }
  return hits(x, y, solids) ? { ...robot, path: [] } : { x, y, heading, path };
}

const spot = (at) => ({ x: (at % COLS) * CELL - HALF[0], y: Math.floor(at / COLS) * CELL - HALF[1] });
const free = (from, to, solids) => {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 1.5);
  for (let i = 0; i <= steps; i += 1) {
    if (hits(from.x + ((to.x - from.x) * i) / (steps || 1), from.y + ((to.y - from.y) * i) / (steps || 1), solids)) return false;
  }
  return true;
};

/** The way from here to there round the things, as a few corners; to the nearest spot it can reach. */
export function pathTo(from, to, solids) {
  const goal = { x: onGrass(to.x, HALF[0]), y: onGrass(to.y, HALF[1]) };
  if (free(from, goal, solids)) return [goal];
  // Every cell that can be reached, nearest first, each knowing where it was reached from.
  const came = new Int32Array(COLS * ROWS).fill(-1);
  const first = Math.round((from.y + HALF[1]) / CELL) * COLS + Math.round((from.x + HALF[0]) / CELL);
  const open = [first];
  came[first] = first;
  let best = first;
  const far = (at) => { const p = spot(at); return Math.hypot(p.x - goal.x, p.y - goal.y); };
  for (let i = 0; i < open.length; i += 1) {
    const at = open[i];
    if (far(at) < far(best)) best = at;
    const [c, r] = [at % COLS, Math.floor(at / COLS)];
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const [nc, nr] = [c + dc, r + dr];
      const next = nr * COLS + nc;
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS || came[next] >= 0 || !free(spot(at), spot(next), solids)) continue;
      came[next] = at;
      open.push(next);
    }
  }
  const cells = [];
  for (let at = best; at !== first; at = came[at]) cells.unshift(spot(at));
  if (cells.length && free(cells.at(-1), goal, solids)) cells.push(goal);
  // Leave out every corner that is not needed.
  const path = [];
  let here = from;
  while (cells.length) {
    let last = cells.length - 1;
    while (last > 0 && !free(here, cells[last], solids)) last -= 1;
    here = cells[last];
    path.push(here);
    cells.splice(0, last + 1);
  }
  return path;
}
