// The soft shade goes into the picture, so that every program shows it: not every one reads colours kept at the corners.

const STEPS = 3; // the small one-colour charts hold each tone in this many times this many strengths of shade
const { max, min, floor, ceil, round } = Math;

/** bake(layout, rgb, strength) -> the triangles with their places in the picture. strength: one number for every corner, 1 is no shade. rgb is changed. */
export function bake({ triangles, size }, rgb, strength) {
  const sum = new Float32Array(size * size), all = new Float32Array(size * size);
  triangles.forEach((t, i) => {
    if (t.plain) return;
    const [A, B, C] = t.uv.map(([u, v]) => [u * size - 0.5, v * size - 0.5]), area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (!area) return;
    const xs = [A[0], B[0], C[0]], ys = [A[1], B[1], C[1]];
    // A little beyond its edges too, faintly, so that no light line stays between two triangles.
    for (let y = max(0, floor(min(...ys) - 2)); y <= min(size - 1, ceil(max(...ys) + 2)); y += 1) for (let x = max(0, floor(min(...xs) - 2)); x <= min(size - 1, ceil(max(...xs) + 2)); x += 1) {
      const b = ((x - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y - A[1])) / area, c = ((B[0] - A[0]) * (y - A[1]) - (x - A[0]) * (B[1] - A[1])) / area, part = [1 - b - c, b, c], inside = part.every((v) => v >= -1e-6), clip = part.map((v) => min(1, max(0, v))), w = inside ? 1 : 1e-3, n = clip[0] + clip[1] + clip[2];
      sum[y * size + x] += (w * clip.reduce((s, v, k) => s + v * strength[i * 3 + k], 0)) / n; all[y * size + x] += w;
    }
  });
  const darker = (at, s) => { const k = s ** (1 / 2.2); for (let q = 0; q < 3; q += 1) rgb[at + q] = round(rgb[at + q] * k); };
  for (let i = 0; i < size * size; i += 1) if (all[i]) darker(i * 3, sum[i] / all[i]);
  // One-colour charts: four tones, each of them now in nine strengths.
  const strong = triangles.map((t, i) => (strength[i * 3] + strength[i * 3 + 1] + strength[i * 3 + 2]) / 3), low = min(...strong), levels = STEPS * STEPS, charts = new Set(triangles.flatMap((t) => (t.plain ? [t.plain] : [])));
  const level = (s) => round(((s - low) / (1 - low || 1)) * (levels - 1)), cell = ({ W }) => W / 2 / STEPS;
  for (const c of charts) for (let y = 0; y < c.H; y += 1) for (let x = 0; x < c.W; x += 1) { const d = cell(c), k = floor((y % (c.H / 2)) / d) * STEPS + floor((x % (c.W / 2)) / d); darker(((floor(c.y) + y) * size + floor(c.x) + x) * 3, low + ((1 - low) * min(levels - 1, k)) / (levels - 1)); }
  return triangles.map((t, i) => {
    if (!t.plain) return t;
    const c = t.plain, d = cell(c), k = level(strong[i]), [u, v] = [0, 1].map((q) => (t.uv[0][q] + t.uv[1][q] + t.uv[2][q]) / 3), x = floor((u * size - c.x) / (c.W / 2)) * (c.W / 2) + ((k % STEPS) + 0.5) * d, y = floor((v * size - c.y) / (c.H / 2)) * (c.H / 2) + (floor(k / STEPS) + 0.5) * d, at = [(floor(c.x) + x) / size, (floor(c.y) + y) / size];
    return { ...t, uv: [at, at, at] };
  });
}
