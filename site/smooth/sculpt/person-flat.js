// The same person for games with a flat cartoon look: no pictures, each piece in a few plain
// colours read from its picture, each a material with a name ("skin 1", "body 2").
const { max, min, floor, hypot } = Math;

// How many plain colours each kind of mesh keeps.
const TONES = { skin: 4, eye: 3, hair: 2, beard: 1, wear: 3, cloth: 1, hands: 1, brow: 1, lash: 1 };

/** The mean colour and alpha of a triangle in a picture, from seven places on it. */
function seen({ w, h, rgb, rgba }, uv, a, b, c) {
  const data = rgba || rgb, n = rgba ? 4 : 3, sum = [0, 0, 0, 0];
  for (const [x, y, z] of [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [2, 2, 1], [2, 1, 2], [1, 2, 2]]) {
    const all = x + y + z, u = (uv[a * 2] * x + uv[b * 2] * y + uv[c * 2] * z) / all, v = (uv[a * 2 + 1] * x + uv[b * 2 + 1] * y + uv[c * 2 + 1] * z) / all;
    const at = (min(h - 1, max(0, floor(v * h))) * w + min(w - 1, max(0, floor(u * w)))) * n;
    for (let k = 0; k < 3; k += 1) sum[k] += data[at + k] / 7;
    sum[3] += (rgba ? data[at + 3] : 255) / 7;
  }
  return sum;
}

/** Few colours that stand for many: far ones first, then each in the middle of its own. */
function few(colours, areas, count) {
  const far = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), nearest = (list, c) => list.reduce((best, q, i) => (far(q, c) < far(list[best], c) ? i : best), 0);
  const whole = areas.reduce((s, v) => s + v, 0) || 1, mean = [0, 1, 2].map((k) => colours.reduce((s, c, i) => s + c[k] * areas[i], 0) / whole), list = [mean];
  while (list.length < count) {
    // The colour that is worst served, by its distance and a little by its size.
    let worst = 0, at = 0;
    colours.forEach((c, i) => { const d = far(list[nearest(list, c)], c) * areas[i] ** 0.25; if (d > worst) { worst = d; at = i; } });
    if (far(list[nearest(list, colours[at])], colours[at]) < 14) break;
    list.push([...colours[at]]);
  }
  for (let turn = 0; turn < 8; turn += 1) {
    const sums = list.map(() => [0, 0, 0, 0]);
    colours.forEach((c, i) => { const s = sums[nearest(list, c)]; for (let k = 0; k < 3; k += 1) s[k] += c[k] * areas[i]; s[3] += areas[i]; });
    sums.forEach((s, i) => { if (s[3] > 0) list[i] = s.slice(0, 3).map((v) => v / s[3]); });
  }
  return { list, own: colours.map((c) => nearest(list, c)) };
}

/** Meshes with pictures -> meshes with one plain colour each, at most 32 of them. */
export function flatten(meshes) {
  const out = [], numbers = new Map(), label = (name) => { numbers.set(name, (numbers.get(name) || 0) + 1); return `${name} ${numbers.get(name)}`; };
  for (const mesh of meshes) {
    const { positions: P, normals: N, indices: T, uv, map } = mesh, picked = [], colours = [], areas = [];
    for (let t = 0; t < T.length; t += 3) {
      const [a, b, c] = [T[t], T[t + 1], T[t + 2]], col = map ? seen(map, uv, a, b, c) : [...(mesh.colour || [200, 200, 200]), 255];
      if (col[3] < 128) continue; // cut out of the picture
      const u = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]), v = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]);
      picked.push(t); colours.push(col.slice(0, 3)); areas.push(hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) + 1e-12);
    }
    if (!picked.length) continue;
    const { list, own } = few(colours, areas, TONES[mesh.kind] || 1);
    list.forEach((colour, i) => {
      const at = new Map(), positions = [], normals = [], from = [], indices = [];
      picked.forEach((t, k) => {
        if (own[k] !== i) return;
        for (let q = 0; q < 3; q += 1) {
          const v = T[t + q];
          if (!at.has(v)) { at.set(v, at.size); positions.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); normals.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); if (mesh.from) from.push(mesh.from[v]); }
          indices.push(at.get(v));
        }
      });
      if (!indices.length) return;
      out.push({ name: mesh.name, kind: mesh.kind, label: label(mesh.name || mesh.kind), colour: colour.map((v) => min(255, max(0, v))), positions: Float32Array.from(positions), normals: Float32Array.from(normals), indices: Uint32Array.from(indices), ...(mesh.from ? { from: Uint32Array.from(from) } : {}), rough: 0.9, both: mesh.both });
    });
  }
  return out;
}
