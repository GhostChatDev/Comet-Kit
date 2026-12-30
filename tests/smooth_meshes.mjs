// Small meshes for the tests: a ball, a ring and measures on any indexed mesh.
export function ball(level = 4, r = 1) {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const unit = (p) => { const l = Math.hypot(...p); return p.map((x) => x / l); };
  for (let i = 0; i < v.length; i++) v[i] = unit(v[i]);
  for (let s = 0; s < level; s++) {
    const made = new Map();
    const mid = (a, b) => {
      const key = a < b ? a * 1e7 + b : b * 1e7 + a;
      if (!made.has(key)) { made.set(key, v.length); v.push(unit(v[a].map((x, i) => (x + v[b][i]) / 2))); }
      return made.get(key);
    };
    f = f.flatMap(([a, b, c]) => { const x = mid(a, b), y = mid(b, c), z = mid(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; });
  }
  return mesh(v.map((p) => p.map((x) => x * r)), f, v);
}
export function torus(nu = 64, nv = 32, R = 1, r = 0.3) {
  const v = [], n = [], f = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = (i / nu) * 2 * Math.PI, b = (j / nv) * 2 * Math.PI;
    n.push([Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)]);
    v.push([(R + r * Math.cos(b)) * Math.cos(a), r * Math.sin(b), (R + r * Math.cos(b)) * Math.sin(a)]);
    const x = i * nv + j, y = ((i + 1) % nu) * nv + j, z = ((i + 1) % nu) * nv + ((j + 1) % nv), w = i * nv + ((j + 1) % nv);
    f.push([x, z, y], [x, w, z]);
  }
  return mesh(v, f, n);
}
export function mesh(v, f, n) {
  return {
    positions: Float32Array.from(v.flat()), indices: Uint32Array.from(f.flat()),
    normals: Float32Array.from(n.flat()),
    colours: Float32Array.from(v.flatMap((p) => (p[1] > 0.0001 ? [1, 0, 0] : [0, 0, 1]))),
    weights: Float32Array.from(v.flatMap((p) => { const t = Math.min(1, Math.max(0, p[1] + 0.5)); return [t, 1 - t, 0, 0]; })),
  };
}
export function together(a, b) {
  const out = {}, base = a.positions.length / 3;
  for (const k of Object.keys(a)) out[k] = new a[k].constructor([...a[k], ...(k === 'indices' ? b[k].map((i) => i + base) : b[k])]);
  return out;
}
export const triangles = (m) => m.indices.length / 3;
// Every directed edge once and its opposite once: closed, and all faces turned the same way.
export function openEdges(m) {
  const seen = new Map();
  for (let i = 0; i < m.indices.length; i += 3) for (let k = 0; k < 3; k++) {
    const key = `${m.indices[i + k]},${m.indices[i + (k + 1) % 3]}`;
    seen.set(key, (seen.get(key) || 0) + 1);
  }
  let bad = 0;
  for (const [key, c] of seen) { const [a, b] = key.split(','); if (c !== 1 || seen.get(`${b},${a}`) !== 1) bad++; }
  return bad;
}
export function pieces(m) {
  const up = Array.from({ length: m.positions.length / 3 }, (_, i) => i);
  const top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < m.indices.length; i += 3) for (let k = 1; k < 3; k++) up[top(m.indices[i + k])] = top(m.indices[i]);
  return new Set([...m.indices].map(top)).size;
}
export function volume(m) {
  let v = 0;
  const p = (i) => m.positions.subarray(i * 3, i * 3 + 3);
  for (let i = 0; i < m.indices.length; i += 3) {
    const a = p(m.indices[i]), b = p(m.indices[i + 1]), c = p(m.indices[i + 2]);
    v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return v;
}
