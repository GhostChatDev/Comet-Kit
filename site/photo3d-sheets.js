// Photo to 3D, laying the model flat for its texture: each triangle goes to the side it faces, and what hides
// behind something else goes to a sheet of its own.
const { min, max, abs, ceil, sqrt } = Math;

// The four ways the model is laid flat: how far right, and how near, a place is. Down is always down.
export const WAYS = [
  { dir: [0, 1], right: (p, g) => p[0] - 1.5, near: (p) => p[2], view: "front" },
  { dir: [0, -1], right: (p, g) => g.W - (p[0] - 1.5), near: (p) => -p[2], view: "back" },
  { dir: [1, 0], right: (p, g) => g.D - (p[2] - 1.5), near: (p) => p[0], view: "side" },
  { dir: [-1, 0], right: (p) => p[2] - 1.5, near: (p) => -p[0], view: "side" },
];

/** Places to ask a small triangle at: corners, edges, middle. */
export const TOUCH = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]];

/** Calls each(dot, a, b, c) for the dots of a triangle on a grid, with the shares of its corners. */
export function raster(A, B, C, w, h, slack, each) {
  const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
  if (abs(area) < 1e-9) return;
  for (let y = max(0, ceil(min(A[1], B[1], C[1]) - 1)); y <= min(h - 1, max(A[1], B[1], C[1])); y += 1) for (let x = max(0, ceil(min(A[0], B[0], C[0]) - 1)); x <= min(w - 1, max(A[0], B[0], C[0])); x += 1) {
    const px = x + 0.5, py = y + 0.5, a = ((B[0] - px) * (C[1] - py) - (B[1] - py) * (C[0] - px)) / area, b = ((C[0] - px) * (A[1] - py) - (C[1] - py) * (A[0] - px)) / area, c = 1 - a - b;
    if (a >= -slack && b >= -slack && c >= -slack) each(y * w + x, a, b, c);
  }
}

/** Sorts the triangles into flat sheets: by the way they face, and hidden ones on a sheet of their own. */
export function sheetsOf({ points, normals, index }, grid) {
  const lists = WAYS.map(() => []), sheets = [], many = index.length / 3, go = new Uint8Array(many), turn = new Float32Array(many * 4), beside = new Int32Array(index.length).fill(-1), edges = new Map();
  for (let t = 0; t < index.length; t += 3) {
    let nx = 0, nz = 0;
    for (let e = 0; e < 3; e += 1) { nx += normals[index[t + e] * 3]; nz += normals[index[t + e] * 3 + 2]; }
    go[t / 3] = nz >= abs(nx) * 0.8 ? 0 : -nz >= abs(nx) * 0.8 ? 1 : nx > 0 ? 2 : 3;
    const A = points[index[t]], B = points[index[t + 1]], C = points[index[t + 2]], e = [0, 1, 2].map((k) => B[k] - A[k]), f = [0, 1, 2].map((k) => C[k] - A[k]), fx = e[1] * f[2] - e[2] * f[1], fy = e[2] * f[0] - e[0] * f[2], fz = e[0] * f[1] - e[1] * f[0], l = sqrt(fx * fx + fy * fy + fz * fz) || 1;
    WAYS.forEach(({ dir }, n) => { turn[(t / 3) * 4 + n] = (fx * dir[0] + fz * dir[1]) / l; });
    for (let k = 0; k < 3; k += 1) {
      const a = index[t + k], b = index[t + ((k + 1) % 3)], name = min(a, b) * points.length + max(a, b), other = edges.get(name);
      if (other === undefined) edges.set(name, t + k); else { beside[t + k] = (other / 3) | 0; beside[other] = t / 3; }
    }
  }
  // Lone triangles go where their neighbours go, and none goes where it would be seen edge on: both would show as slivers.
  for (let n = 0; n < 4; n += 1) for (let t = 0; t < many; t += 1) {
    const votes = WAYS.map((_, k) => (turn[t * 4 + k] < 0.12 ? -9 : 0) + turn[t * 4 + k] * 0.5 + (go[t] === k ? 0.5 : 0));
    for (let k = 0; k < 3; k += 1) { const o = beside[t * 3 + k]; if (o >= 0) votes[go[o]] += 1; }
    go[t] = votes.indexOf(max(...votes));
  }
  for (let t = 0; t < many; t += 1) lists[go[t]].push(t * 3);
  lists.forEach((list, n) => {
    const way = WAYS[n], fine = 2, w = ((n < 2 ? grid.W : grid.D) + 4) * fine, h = (grid.H + 4) * fine;
    const spot = (i) => { const p = points[i]; return [(way.right(p, grid) + 2) * fine, (grid.H - (p[1] - 1.5) + 2) * fine, way.near(p)]; };
    for (let layer = 0; list.length; layer += 1) {
      const top = new Float32Array(w * h).fill(-1e9), hidden = [], kept = [], at = list.map((t) => [spot(index[t]), spot(index[t + 1]), spot(index[t + 2])]);
      for (const [A, B, C] of at) raster(A, B, C, w, h, 0.01, (i, a, b, c) => { top[i] = max(top[i], a * A[2] + b * B[2] + c * C[2]); });
      list.forEach((t, k) => {
        const [A, B, C] = at[k];
        let under = false, hit = false;
        raster(A, B, C, w, h, 0.01, (i, a, b, c) => { hit = true; if (top[i] - (a * A[2] + b * B[2] + c * C[2]) > 0.25) under = true; });
        // Too narrow for the grid: ask at its middle, and allow for the slope.
        if (!hit && top[(((A[1] + B[1] + C[1]) / 3) | 0) * w + (((A[0] + B[0] + C[0]) / 3) | 0)] - min(A[2], B[2], C[2]) > 3) under = true;
        (under ? hidden : kept).push(t);
      });
      const last = layer > 6 || !kept.length;
      sheets.push({ way, layer, list: last ? list : kept });
      list = last ? [] : hidden;
    }
  });
  return sheets;
}

/** Places the sheets in rows on one picture. */
export function pack(sheets) {
  const order = [...sheets].sort((a, b) => b.h - a.h), wide = max(...sheets.map((s) => s.w), ceil(sqrt(sheets.reduce((n, s) => n + s.w * s.h, 0)) * 1.15));
  let x = 0, y = 0, row = 0, width = 0;
  for (const s of order) { if (x + s.w > wide) { x = 0; y += row; row = 0; } s.x = x; s.y = y; x += s.w; row = max(row, s.h); width = max(width, x); }
  return { width, height: y + row };
}
