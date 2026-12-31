// Surface nets on a sparse grid: only the blocks of cells near the surface are looked at.
import { EDGES, PATCHES } from "./patches.js";
import { MOST_CELLS, CELL_WORK, TOO_MUCH } from "./limits.js";

const { abs, ceil, min, max } = Math;

/** Triangles of the surface where `distance` is 0, inside `box`, with cells of side `h`. */
// `slack` is how far off the field may be when a block is left out; a flat ellipsoid's is far off.
export function surfaceNets(distance, box, h, shift = 0, { slack = 1.15, meter } = {}) {
  const start = [0, 1, 2].map((i) => box[i] - h * (1.5 + shift));
  const size = [0, 1, 2].map((i) => ceil((box[i + 3] - start[i]) / h) + 2);
  const [nx, ny] = size;
  const key = (i, j, k) => i + (nx + 1) * (j + (ny + 1) * k);
  const values = new Map();
  const value = (i, j, k) => {
    const at = key(i, j, k);
    let v = values.get(at);
    if (v === undefined) values.set(at, (v = distance(start[0] + i * h, start[1] + j * h, start[2] + k * h)));
    return v;
  };
  const cells = [];
  const look = (i, j, k, n) => {
    if (i >= size[0] || j >= size[1] || k >= size[2]) return;
    const mid = [i, j, k].map((v, a) => start[a] + (v + n / 2) * h);
    if (abs(distance(...mid)) > n * h * slack) return;
    if (n === 1) {
      // With a wide slack only the cells the surface crosses are kept, or there are too many.
      if (slack > 1.15) {
        let low = 0;
        for (let c = 0; c < 8; c += 1) if (value(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2)) < 0) low += 1;
        if (low === 0 || low === 8) return;
      }
      if (cells.length >= MOST_CELLS) throw new Error(TOO_MUCH);
      meter?.spend(CELL_WORK);
      cells.push([i, j, k]);
      return;
    }
    const half = n / 2;
    for (let c = 0; c < 8; c += 1) look(i + (c & 1) * half, j + ((c >> 1) & 1) * half, k + (c >> 2) * half, half);
  };
  let top = 1;
  while (top < max(...size)) top *= 2;
  look(0, 0, 0, top);

  const positions = [], indices = [], owner = new Map(), crossings = [];
  for (const [i, j, k] of cells) {
    const d = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => value(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2)));
    const mask = d.reduce((m, v, c) => m | ((v < 0 ? 1 : 0) << c), 0);
    if (mask === 0 || mask === 255) continue;
    const vertex = new Array(12);
    for (const patch of PATCHES[mask]) {
      const sum = [0, 0, 0];
      for (const e of patch) {
        const [a, b] = EDGES[e];
        const t = min(0.98, max(0.02, d[a] / (d[a] - d[b])));
        for (let axis = 0; axis < 3; axis += 1) {
          const from = (a >> axis) & 1, to = (b >> axis) & 1;
          sum[axis] += from + (to - from) * t;
        }
      }
      for (const e of patch) vertex[e] = positions.length / 3;
      positions.push(...[i, j, k].map((v, axis) => start[axis] + (v + sum[axis] / patch.length) * h));
    }
    owner.set(key(i, j, k), vertex);
    // The three edges that leave this cell's first corner.
    [1, 2, 4].forEach((bit, axis) => { if ((d[0] < 0) !== (d[bit] < 0)) crossings.push([i, j, k, axis, d[0] < 0]); });
  }

  // Round each crossed edge: the four cells that share it, and the edge's number in each.
  const ROUND = [
    [[0, -1, -1, 3], [0, 0, -1, 2], [0, 0, 0, 0], [0, -1, 0, 1]],
    [[-1, 0, -1, 7], [-1, 0, 0, 5], [0, 0, 0, 4], [0, 0, -1, 6]],
    [[-1, -1, 0, 11], [0, -1, 0, 10], [0, 0, 0, 8], [-1, 0, 0, 9]],
  ];
  const apart = (a, b) => [0, 1, 2].reduce((s, i) => s + (positions[a * 3 + i] - positions[b * 3 + i]) ** 2, 0);
  for (const [i, j, k, axis, out] of crossings) {
    const four = ROUND[axis].map(([x, y, z, e]) => owner.get(key(i + x, j + y, k + z))?.[e]);
    if (four.some((v) => v === undefined)) continue;
    const [a, b, c, d] = out ? four : four.reverse();
    if (apart(a, c) <= apart(b, d)) indices.push(a, b, c, a, c, d);
    else indices.push(a, b, d, b, c, d);
  }
  return { positions, indices };
}
