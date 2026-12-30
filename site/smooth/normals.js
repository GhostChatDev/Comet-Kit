// The normals of a mesh from its own triangles, each counted by its size.
export function normalsOf(positions, indices) {
  const out = new Float32Array(positions.length);
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t] * 3, indices[t + 1] * 3, indices[t + 2] * 3];
    const u = [0, 1, 2].map((i) => positions[b + i] - positions[a + i]), v = [0, 1, 2].map((i) => positions[c + i] - positions[a + i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const p of [a, b, c]) for (let i = 0; i < 3; i += 1) out[p + i] += n[i];
  }
  for (let v = 0; v < out.length; v += 3) {
    const long = Math.hypot(out[v], out[v + 1], out[v + 2]) || 1;
    for (let i = 0; i < 3; i += 1) out[v + i] /= long;
  }
  return out;
}
