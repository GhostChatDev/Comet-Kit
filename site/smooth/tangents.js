// Adds `tangents` (x, y, z, side) to a mesh with uv, the way glTF, Godot and three.js read
// them: the tangent runs with u, and cross(normal, tangent) * side points up the picture.
export function addTangents(mesh) {
  const { positions: P, normals: N, uv, indices: I } = mesh, count = P.length / 3;
  const du = new Float64Array(count * 3), up = new Float64Array(count * 3);
  for (let i = 0; i < I.length; i += 3) {
    const [a, b, c] = [I[i], I[i + 1], I[i + 2]];
    const s1 = uv[b * 2] - uv[a * 2], t1 = uv[b * 2 + 1] - uv[a * 2 + 1];
    const s2 = uv[c * 2] - uv[a * 2], t2 = uv[c * 2 + 1] - uv[a * 2 + 1];
    const det = s1 * t2 - s2 * t1;
    if (!det) continue;
    for (let k = 0; k < 3; k++) {
      const e1 = P[b * 3 + k] - P[a * 3 + k], e2 = P[c * 3 + k] - P[a * 3 + k];
      const u = (e1 * t2 - e2 * t1) / det, v = -(e2 * s1 - e1 * s2) / det;
      for (const x of [a, b, c]) { du[x * 3 + k] += u * Math.abs(det); up[x * 3 + k] += v * Math.abs(det); }
    }
  }
  const out = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) {
    const n = [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]];
    let t = [du[v * 3], du[v * 3 + 1], du[v * 3 + 2]];
    const d = t[0] * n[0] + t[1] * n[1] + t[2] * n[2];
    t = t.map((x, k) => x - n[k] * d);
    let l = Math.hypot(...t);
    if (!(l > 1e-12)) {
      t = Math.abs(n[0]) < 0.9 ? [1 - n[0] * n[0], -n[0] * n[1], -n[0] * n[2]] : [-n[1] * n[0], 1 - n[1] * n[1], -n[1] * n[2]];
      l = Math.hypot(...t);
    }
    out.set([t[0] / l, t[1] / l, t[2] / l], v * 4);
    const side = (n[1] * t[2] - n[2] * t[1]) * up[v * 3] + (n[2] * t[0] - n[0] * t[2]) * up[v * 3 + 1] + (n[0] * t[1] - n[1] * t[0]) * up[v * 3 + 2];
    out[v * 4 + 3] = side < 0 ? -1 : 1;
  }
  mesh.tangents = out;
  return mesh;
}
