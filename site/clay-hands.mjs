// What hands leave in clay, as formulas of the place alone, so there is no seam anywhere:
// uneven lumps, thumb presses that meet in soft ridges, and here and there a fingerprint.
const dice = (x, y, z, k) => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(k, 1911520717);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

/** Soft uneven ground, -1 to 1. */
export function lumps(x, y, z, k = 0) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), ease = (t) => t * t * (3 - 2 * t), u = ease(x - a), v = ease(y - b), w = ease(z - c);
  const line = (j, l) => dice(a, b + j, c + l, k) * (1 - u) + dice(a + 1, b + j, c + l, k) * u, face = (l) => line(0, l) * (1 - v) + line(1, l) * v;
  return (face(0) * (1 - w) + face(1) * w) * 2 - 1;
}

const THUMB = 4.4, PRINT = 0.5; // cells from one press to the next, and from ridge to ridge of a print
const kept = new Map(); // the presses round each block of space: worked out once
function pressesBy(a, b, c) {
  const key = ((a + 512) * 1024 + b + 512) * 1024 + c + 512;
  let list = kept.get(key);
  if (list) return list;
  if (kept.size > 20000) kept.clear();
  list = new Float64Array(27 * 4);
  let n = 0;
  for (let i = a - 1; i <= a + 1; i += 1) for (let j = b - 1; j <= b + 1; j += 1) for (let l = c - 1; l <= c + 1; l += 1) for (const v of [(i + dice(i, j, l, 1)) * THUMB, (j + dice(i, j, l, 2)) * THUMB, (l + dice(i, j, l, 3)) * THUMB, dice(i, j, l, 4)]) list[n++] = v;
  kept.set(key, list);
  return list;
}
/** Height of the skin at a place, in cells: presses up to a fifth of a cell deep, ridges far finer. */
export function pressed(x, y, z) {
  const list = pressesBy(Math.floor(x / THUMB), Math.floor(y / THUMB), Math.floor(z / THUMB));
  let near = Infinity, who = 0, px = 0, py = 0, pz = 0;
  for (let i = 0; i < list.length; i += 4) {
    const dx = x - list[i], dy = y - list[i + 1], dz = z - list[i + 2], far = dx * dx + dy * dy + dz * dz;
    if (far < near) { near = far; who = list[i + 3]; px = dx; py = dy; pz = dz; }
  }
  const cup = 0.2 * Math.min(1, near / (THUMB * THUMB * 0.55));
  if (who > 0.3) return cup;
  // A print: rings drawn long, bent a little, fading out at the edge of the thumb.
  const turn = who * 60, u = px * Math.cos(turn) + py * Math.sin(turn) + 0.5 * pz, v = (py * Math.cos(turn) - px * Math.sin(turn)) * 0.6 + 0.4 * pz + 0.25 * lumps(x * 0.8, y * 0.8, z * 0.8, 5);
  return cup + 0.022 * Math.max(0, 1 - near / 6) * Math.sin((2 * Math.PI * Math.hypot(u, v)) / PRINT);
}
