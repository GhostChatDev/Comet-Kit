// A thin shell has two faces so close that laying a point on the surface can throw it across to
// the other one, and a triangle then faces into the solid. Such points go back where they were.
import { slope } from "./tidy.js";

const facing = (p, a, b, c) => {
  const u = [0, 1, 2].map((i) => p[b * 3 + i] - p[a * 3 + i]), v = [0, 1, 2].map((i) => p[c * 3 + i] - p[a * 3 + i]);
  const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const long = Math.hypot(...f) || 1;
  return f.map((x) => x / long);
};

/** Changes `made` in place: no triangle is turned far from how it faced at the places `before`. */
export function unfold(distance, before, made, indices) {
  const { positions, normals } = made, back = new Set();
  for (let changed = true; changed;) {
    changed = false;
    for (let f = 0; f < indices.length; f += 3) {
      const [a, b, c] = [indices[f], indices[f + 1], indices[f + 2]];
      const was = facing(before, a, b, c), is = facing(positions, a, b, c);
      if (was[0] * is[0] + was[1] * is[1] + was[2] * is[2] >= 0.6) continue;
      for (const v of [a, b, c]) {
        if (back.has(v)) continue;
        back.add(v);
        changed = true;
        positions.set(before.subarray(v * 3, v * 3 + 3), v * 3);
        const g = slope(distance, before[v * 3], before[v * 3 + 1], before[v * 3 + 2], 0.004), long = Math.hypot(...g) || 1;
        normals.set(g.map((x) => x / long), v * 3);
      }
    }
  }
  return made;
}
