// The sculpted lizard guard: light model, charts and the three pictures.
// bakeGuard({ size }) -> { mesh, colour, normal, orm, size, times }. Works in Node and a worker.
// A first look: bakeGuard({ size: 512, coarse: 1.7, triangles: 20000 }).
import { unwrap } from "../unwrap.js";
import { pieces } from "./bake-pieces.js";
import { lowModel } from "./bake-low.js";
import { bakeTexels } from "./bake-texel.js";

function joined(low) {
  const total = low.reduce((s, m) => s + m.positions.length / 3, 0);
  const positions = new Float32Array(total * 3), normals = new Float32Array(total * 3), group = new Uint8Array(total), indices = [];
  let first = 0;
  low.forEach((m, g) => {
    positions.set(m.positions, first * 3);
    normals.set(m.normals, first * 3);
    group.fill(g, first, first + m.positions.length / 3);
    for (const i of m.indices) indices.push(first + i);
    first += m.positions.length / 3;
  });
  return { positions, normals, group, indices: Uint32Array.from(indices) };
}

// The face is looked at first; the tail and the legs last.
const density = (x, y, z) => (y > 1.56 && z > -0.1 ? 1.6 : y > 1.0 ? 1.05 : 0.85);

export function lightModel({ triangles = 32000, coarse = 1 } = {}) {
  const list = pieces("fast");
  return { list, low: lowModel(list, triangles, coarse) };
}

export function bakeGuard({ size = 1024, triangles, coarse, model } = {}) {
  const clock = () => performance.now(), start = clock();
  const { list, low } = model || lightModel({ triangles, coarse });
  const times = { low: clock() - start };
  let t = clock();
  const mesh = unwrap(joined(low), { size, density, border: Math.max(4, size >> 8) });
  times.charts = clock() - t;
  t = clock();
  const made = bakeTexels(mesh, list, size);
  times.texels = clock() - t;
  times.all = clock() - start;
  return { mesh, ...made, size, times, triangles: mesh.indices.length / 3 };
}
