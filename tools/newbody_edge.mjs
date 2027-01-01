// Skin at a cloth's edge: a corner that would sit under the cloth at one slider setting and beside it
// at another is nudged a few millimetres, to be one or the other at every setting.
const { abs, hypot } = Math;

export function settleEdge(skin, cloths, shown, ends, under) {
  const names = ["", ...ends], count = skin.pos.length / 3;
  // What each setting adds to the corners, worked out once.
  const added = (part, k) => {
    const d = new Float32Array(part.pos.length);
    for (const one of k.split(" ")) part.shapes[one]?.forEach((v, i) => { d[i] += v; });
    return d;
  };
  const deltas = names.map((k) => added(skin, k));
  const cloth = names.map((k) => cloths.map((c) => { const d = added(c, k); return { tris: c.tris, pos: c.pos.map((v, i) => v + d[i]) }; }));
  // Corners in one place (a picture's seam) share their normal and move together, or the skin tears.
  const first = new Map(), same = Array.from({ length: count }, (_, i) => { const key = [0, 1, 2].map((c) => skin.pos[i * 3 + c].toFixed(4)).join(); if (!first.has(key)) first.set(key, []); first.get(key).push(i); return first.get(key); });
  const faces = Array.from({ length: count }, () => []);
  skin.tris.forEach((v, t) => faces[v].push(t - (t % 3)));
  const place = (n, i) => [0, 1, 2].map((c) => skin.pos[i * 3 + c] + deltas[n][i * 3 + c]);
  const normal = (n, i) => {
    const sum = [0, 0, 0];
    for (const v of same[i]) for (const t of faces[v]) {
      const [a, b, c] = [skin.tris[t], skin.tris[t + 1], skin.tris[t + 2]].map((x) => place(n, x)), e = b.map((x, k) => x - a[k]), f = c.map((x, k) => x - a[k]);
      sum[0] += e[1] * f[2] - e[2] * f[1]; sum[1] += e[2] * f[0] - e[0] * f[2]; sum[2] += e[0] * f[1] - e[1] * f[0];
    }
    const l = hypot(...sum) || 1;
    return sum.map((x) => x / l);
  };
  // Only the cloth near a corner can cover it: 14 cm is how far `under` looks, and no nudge is over 2 cm.
  const kept = new Map();
  const near = (n, i) => {
    const key = n * count + i;
    if (!kept.has(key)) {
      const o = place(n, i);
      kept.set(key, cloth[n].map(({ pos, tris }) => {
        const list = [];
        for (let t = 0; t < tris.length; t += 3) { const a = tris[t] * 3; if (abs(pos[a] - o[0]) < 0.18 && abs(pos[a + 1] - o[1]) < 0.18 && abs(pos[a + 2] - o[2]) < 0.18) list.push(tris[t], tris[t + 1], tris[t + 2]); }
        return { pos, tris: list };
      }));
    }
    return kept.get(key);
  };
  const inside = (n, i) => under({ pos: place(n, i), nor: normal(n, i) }, 0, near(n, i), -0.0003, n ? 0.001 : 0.002);
  // The setting that failed last is asked first: most tries end there.
  const last = new Int16Array(count).fill(1);
  const unsure = (i) => {
    if (!inside(0, i)) return false;
    if (!inside(last[i], i)) return true;
    for (let n = 1; n < names.length; n += 1) if (!inside(n, i)) { last[i] = n; return true; }
    return false;
  };
  const open = () => same.map((_, i) => i).filter(unsure);
  // Every way to push: along the axes and the slants between them. Seen skin gives 3 mm, which
  // nobody sees, and under the chin a little more each round; skin under the cloth may give more.
  const ways = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z]))).filter((w) => w.some(Boolean)).map((w) => w.map((x) => x / hypot(...w)));
  const gave = new Float32Array(count);
  const settle = (i, j, mm) => {
    const was = same[j].map((v) => [0, 1, 2].map((c) => skin.pos[v * 3 + c]));
    const put = (way, by) => same[j].forEach((v, k) => { for (let c = 0; c < 3; c += 1) skin.pos[v * 3 + c] = was[k][c] + way[c] * by; });
    for (const way of ways) { put(way, mm / 1000); if (!unsure(i)) { same[j].forEach((v) => { gave[v] += mm; }); return true; } }
    put([0, 0, 0], 0);
    return false;
  };
  const beside = (i) => [...new Set(same[i].flatMap((v) => faces[v].flatMap((t) => [skin.tris[t], skin.tris[t + 1], skin.tris[t + 2]])))].filter((v) => !same[i].includes(v));
  // A push tilts its neighbours too, so go round again until nothing is unsure.
  let left = open();
  for (let round = 0; round < 12 && left.length; round += 1) {
    for (const i of left) {
      if (!unsure(i)) continue;
      const most = (j) => (!shown.has(j) ? 16 : abs(skin.pos[j * 3]) > 0.055 ? 3 : 3 + round * 0.4);
      [0.5, 1, 1.5, 2, 3, 4, 6, 9, 16].some((mm) => [i, ...beside(i)].some((j) => gave[j] + mm <= most(j) && settle(i, j, mm)));
    }
    left = open();
  }
  return left.length;
}
