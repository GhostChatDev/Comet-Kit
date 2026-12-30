// unwrap(mesh) -> the same surface with `uv` in one square picture and `tangents`.
// Vertices on a chart border are doubled; positions do not move.
import { makeCharts } from './charts.js';
import { packShapes, profile } from './pack-boxes.js';
import { addTangents } from './tangents.js';

// The chart laid flat, turned so that its box is small and lies on its long side.
function lay(chart, positions, indices, stretch) {
  const [e1, e2] = chart.basis, verts = [...new Set(chart.faces.flatMap((f) => [indices[f * 3], indices[f * 3 + 1], indices[f * 3 + 2]]))];
  const flat = verts.map((v) => {
    const x = positions[v * 3], y = positions[v * 3 + 1], z = positions[v * 3 + 2];
    return [(x * e1[0] + y * e1[1] + z * e1[2]) * stretch, (x * e2[0] + y * e2[1] + z * e2[2]) * stretch];
  });
  let best = null;
  for (let step = 0; step < 24; step++) {
    const c = Math.cos((step * Math.PI) / 24), s = Math.sin((step * Math.PI) / 24);
    const turned = flat.map(([x, y]) => [x * c - y * s, x * s + y * c]);
    const low = [Infinity, Infinity], high = [-Infinity, -Infinity];
    for (const p of turned) for (let k = 0; k < 2; k++) { low[k] = Math.min(low[k], p[k]); high[k] = Math.max(high[k], p[k]); }
    const w = high[0] - low[0], h = high[1] - low[1];
    if (!best || w * h < best.w * best.h) best = { w, h, points: turned.map(([x, y]) => [x - low[0], y - low[1]]) };
  }
  // A quarter turn without mirroring, so the long side lies flat.
  if (best.h > best.w) best = { w: best.h, h: best.w, points: best.points.map(([x, y]) => [best.h - y, x]) };
  return { ...best, verts };
}

// size: picture side. border: free texels round each chart. density: (x, y, z) -> times more texels.
export function unwrap(mesh, { size = 1024, border = Math.max(2, Math.round(size / 256)), density, apart } = {}) {
  const { positions, indices } = mesh;
  // apart(x, y, z): triangles with different answers never share a chart.
  const kind = apart && Array.from({ length: indices.length / 3 }, (_, f) => {
    const [x, y, z] = [0, 1, 2].map((k) => [0, 1, 2].reduce((s, c) => s + positions[indices[f * 3 + c] * 3 + k], 0) / 3);
    return apart(x, y, z);
  });
  const { chart, charts } = makeCharts(positions, indices, { kind });
  const flats = charts.map((c) => {
    let stretch = 1;
    if (density) {
      let sum = 0;
      for (const f of c.faces) {
        const v = indices[f * 3];
        sum += density(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]);
      }
      stretch = sum / c.faces.length;
    }
    return lay(c, positions, indices, stretch);
  });
  const shapesAt = (scale) => charts.map((c, i) => {
    const f = flats[i], place = new Map(f.verts.map((v, k) => [v, f.points[k]]));
    const flat = c.faces.map((face) => [0, 1, 2].flatMap((k) => { const p = place.get(indices[face * 3 + k]); return [p[0] * scale + 0.5, p[1] * scale + 0.5]; }));
    return profile(flat, Math.ceil(f.w * scale) + 1, border);
  });
  let low = 0, high = (size - 2 * border - 2) / Math.max(...flats.map((f) => f.w), 1e-9), places = null, scale = 0;
  for (let i = 0; i < 12; i++) {
    const mid = (low + high) / 2, fit = packShapes(shapesAt(mid), size);
    if (fit) { low = mid; places = fit; scale = mid; } else high = mid;
  }
  if (!places) throw new Error(`unwrap: ${charts.length} charts do not fit in ${size} texels`);
  const count = positions.length / 3, from = [], uv = [], out = new Uint32Array(indices.length);
  charts.forEach((c, i) => {
    const flat = flats[i], here = new Map();
    flat.verts.forEach((v, k) => {
      here.set(v, from.length);
      from.push(v);
      uv.push((places[i][0] + border + 0.5 + flat.points[k][0] * scale) / size, (places[i][1] + border + 0.5 + flat.points[k][1] * scale) / size);
    });
    for (const f of c.faces) for (let k = 0; k < 3; k++) out[f * 3 + k] = here.get(indices[f * 3 + k]);
  });
  const result = { indices: out, uv: Float32Array.from(uv), charts: chart };
  for (const [name, data] of Object.entries(mesh)) {
    if (name === 'indices' || name === 'uv' || name === 'tangents' || name === 'charts') continue;
    const width = data.length / count, list = new data.constructor(from.length * width);
    from.forEach((v, i) => { for (let k = 0; k < width; k++) list[i * width + k] = data[v * width + k]; });
    result[name] = list;
  }
  return addTangents(result);
}
