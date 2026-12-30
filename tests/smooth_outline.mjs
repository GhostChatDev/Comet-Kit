// Measures for the form tests.

/** The mean distance of the surface (middles of triangles and of edges) to the exact field. */
export function strayOf({ positions: p, indices: n }, distance) {
  let sum = 0, many = 0;
  const WHERE = [[1 / 3, 1 / 3], [0.5, 0], [0.5, 0.5], [0, 0.5]];
  for (let f = 0; f < n.length; f += 3) {
    for (const [s, t] of WHERE) {
      const q = [0, 1, 2].map((k) => p[n[f] * 3 + k] * (1 - s - t) + p[n[f + 1] * 3 + k] * s + p[n[f + 2] * 3 + k] * t);
      sum += Math.abs(distance(...q));
      many += 1;
    }
  }
  return sum / many;
}

/**
 * The turns, in degrees, between neighbouring edges of the outline seen from the front, where it
 * passes the window [x0, y0, x1, y1]. The outline is the upper rim of what the mesh covers.
 */
export function outlineTurns({ positions: p, indices: n }, [x0, y0, x1, y1]) {
  // The highest point of the mesh above each x, and the edge it lies on.
  const steps = 800, top = new Array(steps + 1).fill(null);
  for (let f = 0; f < n.length; f += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = n[f + k], b = n[f + ((k + 1) % 3)];
      const ax = p[a * 3], ay = p[a * 3 + 1], bx = p[b * 3], by = p[b * 3 + 1];
      if (ax >= bx) continue;
      for (let i = Math.max(0, Math.ceil(((ax - x0) / (x1 - x0)) * steps)); i <= steps; i += 1) {
        const x = x0 + ((x1 - x0) * i) / steps;
        if (x > bx) break;
        const y = ay + ((by - ay) * (x - ax)) / (bx - ax);
        if (y >= y0 && y <= y1 && (!top[i] || y > top[i].y)) top[i] = { y, a, b, slope: Math.atan2(by - ay, bx - ax) };
      }
    }
  }
  // Edges that hold the rim over a fair stretch, in order: a sliver that pokes out by nothing is no edge.
  const runs = [];
  for (const at of top) {
    if (!at) continue;
    const last = runs.at(-1);
    if (last && last.a === at.a && last.b === at.b) last.many += 1;
    else runs.push({ ...at, many: 1 });
  }
  const kept = runs.filter((r) => r.many >= 4);
  return kept.slice(1).map((r, i) => (Math.abs(r.slope - kept[i].slope) * 180) / Math.PI);
}
