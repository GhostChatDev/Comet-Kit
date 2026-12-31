// Makes a raw net sound: drops crumbs, counts open edges, and lays the points on the surface.
const { hypot, min } = Math;

/** Keep the pieces that have at least 1% of the triangles. */
export function dropCrumbs({ positions, indices }) {
  const parent = Int32Array.from({ length: positions.length / 3 }, (_, i) => i);
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (let t = 0; t < indices.length; t += 3) {
    parent[find(indices[t + 1])] = find(indices[t]);
    parent[find(indices[t + 2])] = find(indices[t]);
  }
  const sizes = new Map();
  for (let t = 0; t < indices.length; t += 3) sizes.set(find(indices[t]), (sizes.get(find(indices[t])) || 0) + 1);
  const least = indices.length / 3 / 99;
  const number = new Map(), kept = { positions: [], indices: [] };
  for (let t = 0; t < indices.length; t += 1) {
    const v = indices[t];
    if (sizes.get(find(v)) < least) continue;
    if (!number.has(v)) {
      number.set(v, kept.positions.length / 3);
      kept.positions.push(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]);
    }
    kept.indices.push(number.get(v));
  }
  return kept;
}

/** True when each edge is used once each way. */
export function isClosed({ indices }) {
  const seen = new Set();
  for (let t = 0; t < indices.length; t += 1) {
    const a = indices[t], b = indices[t - (t % 3) + ((t + 1) % 3)];
    const edge = a * 1e6 + b;
    if (seen.has(edge)) return false;
    seen.add(edge);
  }
  return [...seen].every((edge) => seen.has((edge % 1e6) * 1e6 + Math.floor(edge / 1e6)));
}

export function slope(distance, x, y, z, e = 2e-4) {
  return [
    distance(x + e, y, z) - distance(x - e, y, z),
    distance(x, y + e, z) - distance(x, y - e, z),
    distance(x, y, z + e) - distance(x, y, z - e),
  ].map((v) => v / (2 * e));
}

/** Newton steps onto the surface; returns points and the field's normals. */
export function settle(distance, positions, h) {
  const points = Float32Array.from(positions), normals = new Float32Array(points.length);
  for (let v = 0; v < points.length; v += 3) {
    let p = [points[v], points[v + 1], points[v + 2]];
    for (let step = 0; step < 2; step += 1) {
      const d = distance(...p), g = slope(distance, ...p), g2 = g[0] ** 2 + g[1] ** 2 + g[2] ** 2;
      if (g2 < 1e-8) break;
      const long = min(1, (0.5 * h * Math.sqrt(g2)) / (Math.abs(d) || 1));
      p = p.map((c, i) => c - (g[i] * d * long) / g2);
    }
    points.set(p, v);
    const g = slope(distance, p[0], p[1], p[2], Math.max(2e-4, h * 0.2));
    const length = hypot(...g) || 1;
    normals.set(g.map((c, i) => (hypot(...g) ? c / length : i === 1 ? 1 : 0)), v);
  }
  return { positions: points, normals };
}
