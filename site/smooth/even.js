// After thinning: swaps diagonals and slides points along the surface, so that the triangles
// are even and the light runs smoothly over them. Sharp edges stay where they are.
import { settle } from "./tidy.js";

const { acos, max, min, hypot } = Math;

const corner = (p, a, b, c) => {
  const u = [0, 1, 2].map((i) => p[b * 3 + i] - p[a * 3 + i]), v = [0, 1, 2].map((i) => p[c * 3 + i] - p[a * 3 + i]);
  return acos(max(-1, min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (hypot(...u) * hypot(...v) || 1))));
};
const facing = (p, n, a, b, c) => {
  const u = [0, 1, 2].map((i) => p[b * 3 + i] - p[a * 3 + i]), v = [0, 1, 2].map((i) => p[c * 3 + i] - p[a * 3 + i]);
  const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const long = hypot(...f) || 1;
  return min(...[a, b, c].map((q) => (f[0] * n[q * 3] + f[1] * n[q * 3 + 1] + f[2] * n[q * 3 + 2]) / long));
};

/** Swap the diagonal of two triangles when the two angles across it add to more than half a turn. */
function swap(p, n, t) {
  const at = new Map(), touched = new Set(), links = new Set();
  const key = (a, b) => `${a} ${b}`;
  for (let f = 0; f < t.length; f += 3) {
    for (let k = 0; k < 3; k += 1) {
      at.set(key(t[f + k], t[f + ((k + 1) % 3)]), [f, t[f + ((k + 2) % 3)]]);
      links.add(key(t[f + k], t[f + ((k + 1) % 3)]));
    }
  }
  for (const [edge, [f, c]] of at) {
    const [a, b] = edge.split(" ").map(Number);
    const other = at.get(key(b, a));
    if (a > b || !other) continue;
    const [g, d] = other;
    if (touched.has(f) || touched.has(g) || links.has(key(c, d)) || links.has(key(d, c))) continue;
    if (corner(p, c, a, b) + corner(p, d, b, a) <= Math.PI + 0.01) continue;
    const before = min(facing(p, n, a, b, c), facing(p, n, b, a, d));
    if (min(facing(p, n, a, d, c), facing(p, n, d, b, c)) < min(before, 0.8)) continue;
    t.splice(f, 3, a, d, c);
    t.splice(g, 3, d, b, c);
    links.add(key(c, d));
    touched.add(f).add(g);
  }
}

/** Each point moves toward the middle of its neighbours, along the surface only. */
function slide(p, n, t) {
  const count = p.length / 3;
  const sum = new Float64Array(count * 3), many = new Int32Array(count), sharp = new Uint8Array(count);
  for (let f = 0; f < t.length; f += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = t[f + k], b = t[f + ((k + 1) % 3)];
      for (let i = 0; i < 3; i += 1) sum[a * 3 + i] += p[b * 3 + i];
      many[a] += 1;
      if (n[a * 3] * n[b * 3] + n[a * 3 + 1] * n[b * 3 + 1] + n[a * 3 + 2] * n[b * 3 + 2] < 0.75) sharp[a] = sharp[b] = 1;
    }
  }
  const moved = Array.from(p);
  for (let v = 0; v < count; v += 1) {
    if (sharp[v] || !many[v]) continue;
    const step = [0, 1, 2].map((i) => sum[v * 3 + i] / many[v] - p[v * 3 + i]);
    const out = step[0] * n[v * 3] + step[1] * n[v * 3 + 1] + step[2] * n[v * 3 + 2];
    for (let i = 0; i < 3; i += 1) moved[v * 3 + i] += 0.6 * (step[i] - out * n[v * 3 + i]);
  }
  return moved;
}

export function even(distance, start, indices, h) {
  let made = start;
  for (let round = 0; round < 3; round += 1) {
    swap(made.positions, made.normals, indices);
    made = settle(distance, slide(made.positions, made.normals, indices), h);
  }
  return made;
}
