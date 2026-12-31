// Shared by the smooth tests: a small recipe and checks that a mesh is sound.
export const small = () => ({
  smooth: 1, name: "Two balls", height: 1, plan: "biped",
  colours: { skin: "#1f6fb0", light: "#f2d59b" },
  bones: [{ name: "hips", at: [0, 0.7, 0] }, { name: "arm", parent: "hips", at: [0.3, 0.9, 0], mirror: true }],
  parts: [
    { id: "belly", mesh: "body", shape: "ball", at: [0, 0.7, 0], size: [0.4, 0.5, 0.4], bone: "hips", colour: "skin" },
    { id: "arm", mesh: "body", shape: "limb", from: [0.3, 0.9, 0], to: [0.75, 0.6, 0], r: [0.13, 0.09], blend: 0.1, mirror: true, bone: "arm", colour: "skin" },
  ],
});

/** How many edges are not used exactly once in each direction. */
export function openEdges(indices) {
  const seen = new Map();
  for (let t = 0; t < indices.length; t += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = indices[t + k], b = indices[t + ((k + 1) % 3)];
      seen.set(`${a} ${b}`, (seen.get(`${a} ${b}`) || 0) + 1);
    }
  }
  let bad = 0;
  for (const [key, n] of seen) {
    const [a, b] = key.split(" ");
    if (n !== 1 || seen.get(`${b} ${a}`) !== 1) bad += 1;
  }
  return bad;
}

/** Triangle count of each connected piece of a mesh. */
export function pieces(indices, count) {
  const parent = Int32Array.from({ length: count }, (_, i) => i);
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (let t = 0; t < indices.length; t += 3) {
    parent[find(indices[t + 1])] = find(indices[t]);
    parent[find(indices[t + 2])] = find(indices[t]);
  }
  const sizes = new Map();
  for (let t = 0; t < indices.length; t += 3) sizes.set(find(indices[t]), (sizes.get(find(indices[t])) || 0) + 1);
  return [...sizes.values()];
}

/** Six times the volume: above 0 when the triangles face outward. */
export function volume({ positions: p, indices: n }) {
  let v = 0;
  for (let t = 0; t < n.length; t += 3) {
    const [a, b, c] = [n[t] * 3, n[t + 1] * 3, n[t + 2] * 3];
    v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c])
      + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return v / 6;
}
