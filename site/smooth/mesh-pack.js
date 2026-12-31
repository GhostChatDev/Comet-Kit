// After thinning: keep only the used vertices and living triangles, and put every
// per-vertex list (position, normal, colour, weight, joint, anything more) in order.
export function packMesh(mesh, attributes, indices, dead) {
  const count = mesh.positions.length / 3;
  const place = new Int32Array(count).fill(-1), from = [];
  const out = [];
  for (let c = 0; c < indices.length; c++) {
    if (dead[(c / 3) | 0]) continue;
    const v = indices[c];
    if (place[v] < 0) { place[v] = from.length; from.push(v); }
    out.push(place[v]);
  }
  const result = { indices: Uint32Array.from(out) };
  for (const [name, data] of Object.entries(attributes)) {
    const size = data.length / count;
    const list = new data.constructor(from.length * size);
    from.forEach((v, i) => { for (let k = 0; k < size; k++) list[i * size + k] = data[v * size + k]; });
    result[name] = list;
  }
  const n = result.normals;
  if (n) for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
  return result;
}

// Mixes skin weights of vertex b into a by t. Joints are numbers of bones, so they are
// matched by number, the four strongest stay and their weights add to 1.
export function mixSkin(weights, joints, a, b, t) {
  if (!joints) {
    let sum = 0;
    for (let k = 0; k < 4; k++) sum += weights[a * 4 + k] = weights[a * 4 + k] * (1 - t) + weights[b * 4 + k] * t;
    if (sum > 0) for (let k = 0; k < 4; k++) weights[a * 4 + k] /= sum;
    return;
  }
  const mixed = new Map();
  for (const [v, share] of [[a, 1 - t], [b, t]]) for (let k = 0; k < 4; k++) {
    const j = joints[v * 4 + k];
    mixed.set(j, (mixed.get(j) || 0) + weights[v * 4 + k] * share);
  }
  const top = [...mixed].sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, 4);
  const sum = top.reduce((s, e) => s + e[1], 0) || 1;
  for (let k = 0; k < 4; k++) {
    joints[a * 4 + k] = top[k]?.[0] ?? 0;
    weights[a * 4 + k] = (top[k]?.[1] ?? 0) / sum;
  }
}
