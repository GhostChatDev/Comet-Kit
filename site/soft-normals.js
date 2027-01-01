// Which way each corner of a model looks, for files that do not say it: soft over a round face, sharp at an edge.
/** positions: 9 numbers for each triangle. Corners on one spot share the directions of their triangles that turn less than `angle` degrees from their own. */
export function softNormals(positions, angle = 32) {
  const count = positions.length / 9, flat = new Float64Array(count * 3), size = new Float64Array(count), spots = new Map(), out = new Float32Array(positions.length), least = Math.cos((angle * Math.PI) / 180);
  const key = (i) => `${Math.round(positions[i] * 1e6)},${Math.round(positions[i + 1] * 1e6)},${Math.round(positions[i + 2] * 1e6)}`;
  for (let t = 0; t < count; t += 1) {
    const p = t * 9, u = [0, 1, 2].map((k) => positions[p + 3 + k] - positions[p + k]), v = [0, 1, 2].map((k) => positions[p + 6 + k] - positions[p + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], long = Math.hypot(...n) || 1;
    size[t] = long; for (let k = 0; k < 3; k += 1) flat[t * 3 + k] = n[k] / long;
    for (let c = 0; c < 3; c += 1) { const at = key(p + c * 3); if (spots.has(at)) spots.get(at).push(t); else spots.set(at, [t]); }
  }
  for (let t = 0; t < count; t += 1) for (let c = 0; c < 3; c += 1) {
    const at = t * 9 + c * 3, sum = [0, 0, 0];
    for (const o of spots.get(key(at))) if (flat[o * 3] * flat[t * 3] + flat[o * 3 + 1] * flat[t * 3 + 1] + flat[o * 3 + 2] * flat[t * 3 + 2] >= least) for (let k = 0; k < 3; k += 1) sum[k] += flat[o * 3 + k] * size[o];
    const long = Math.hypot(...sum) || 1; for (let k = 0; k < 3; k += 1) out[at + k] = sum[k] / long;
  }
  return out;
}
