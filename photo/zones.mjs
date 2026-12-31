// Zones of one paint in the thing. Shade is told from paint by its edge: shade changes slowly, paint at once.
import { calm, features, groups, spread } from "./find.mjs";

/** Zones of one paint each: { of (zone of each dot, -1 outside), list: [{ area }] }, the biggest first. */
export function findZones(picture, { mask, area }) {
  const { width: w, height: h } = picture, f = calm(features(picture), w, h, mask);
  const at = (i) => [f[i * 3], f[i * 3 + 1], f[i * 3 + 2]];
  const apart = (a, b) => Math.hypot((a[0] - b[0]) / 0.055, (a[1] - b[1]) / 0.055, (a[2] - b[2]) / 1.4);
  // A shine is the same paint with a little white light on top, so that difference does not count as paint.
  const shone = ([r, g, l], k) => { const sum = Math.exp(l) * 3; return [(r * sum + k) / (sum + 3 * k), (g * sum + k) / (sum + 3 * k), Math.log(sum / 3 + k)]; };
  const paint = (a, b) => { const [dim, lit] = a[2] < b[2] ? [a, b] : [b, a]; return Math.min(...[0, 0.03, 0.07, 0.12].map((k) => apart(shone(dim, k), lit) + k)); };
  // Leaders: a dot far from all the colours so far starts a new one; then a few rounds of moving to the mean.
  let dots = [];
  // A dot on the outline is half wall, and one between two paints is half of each: they have no say, and get their
  // zone last, from the nearest dot that is sure.
  const inner = Uint8Array.from(mask, (m, i) => (m && [1, -1, w, -w, w + 1, w - 1, -w - 1, 1 - w].every((d) => mask[i + d]) ? 1 : 0));
  const plain = inner.map((v, i) => (v && apart(at(i - 1), at(i + 1)) < 0.6 && apart(at(i - w), at(i + w)) < 0.6 ? 1 : 0));
  const sure = plain.some(Boolean) ? plain : inner.some(Boolean) ? inner : mask;
  for (let i = 0; i < w * h; i += 1) if (sure[i]) dots.push(i);
  let means = [];
  for (let s = 0; s < dots.length; s += 7) { const p = at(dots[s]); if (means.length < 24 && means.every((m) => apart(m, p) > 0.55)) means.push(p); }
  const near = new Int32Array(w * h).fill(-1);
  for (let round = 0; round < 6; round += 1) {
    const sums = means.map(() => [0, 0, 0, 0]);
    for (const i of dots) { const p = at(i); let best = 0, d = 1e9; means.forEach((m, k) => { const e = apart(m, p); if (e < d) { d = e; best = k; } }); near[i] = best; p.forEach((v, k) => { sums[best][k] += v; }); sums[best][3] += 1; }
    means = sums.map((s, k) => (s[3] ? s.slice(0, 3).map((v) => v / s[3]) : means[k]));
  }
  const bits = groups(w, h, (i) => near[i]);
  spread(bits.id, w, h, mask);
  dots = [];
  for (let i = 0; i < w * h; i += 1) if (mask[i]) dots.push(i);
  const into = bits.size.map((_, i) => i);
  const root = (i) => { while (into[i] !== i) i = into[i]; return i; };
  // Join touching zones whose border is soft: compare the paint just inside each side of it. Softest first.
  for (let level = 0.1; level <= 0.86;) {
    const border = new Map(), size = new Map();
    for (const i of dots) {
      const x = i % w, y = (i - x) / w, a = root(bits.id[i]);
      size.set(a, (size.get(a) || 0) + 1);
      for (const step of [x + 1 < w ? 1 : 0, y + 1 < h ? w : 0]) {
        const j = i + step;
        if (!step || !mask[j]) continue;
        const b = root(bits.id[j]);
        if (a === b) continue;
        // Back from the border on either side to a sure dot, as long as that is still the same zone.
        let p = i, q = j;
        for (let s = 0; s < 6 && (s < 2 || !sure[p]) && mask[p - step] && root(bits.id[p - step]) === a; s += 1) p -= step;
        for (let s = 0; s < 6 && (s < 2 || !sure[q]) && mask[q + step] && root(bits.id[q + step]) === b; s += 1) q += step;
        const key = Math.min(a, b) * w * h + Math.max(a, b), e = border.get(key) || [0, 0, a, b];
        if (sure[p] && sure[q]) { e[0] += paint(at(p), at(q)); e[1] += 1; }
        border.set(key, e);
      }
    }
    const soft = [...border.values()].map(([sum, count, a, b]) => {
      const small = Math.min(size.get(a), size.get(b));
      const step = count ? (sum / count) * (small < area * 0.004 ? 0.75 : 1) : 9;
      return [small < area * 0.0022 ? step / 1000 : step, a, b]; // a crumb always joins, the neighbour most like it first
    }).filter(([step]) => step < level).sort((p, q) => p[0] - q[0]);
    // A zone joins once a round, because its border is another one afterwards.
    const busy = new Set();
    for (const [, a, b] of soft) if (!busy.has(a) && !busy.has(b)) { busy.add(a).add(b); into[size.get(a) < size.get(b) ? a : b] = size.get(a) < size.get(b) ? b : a; }
    if (!soft.length) level += 0.1;
  }
  const sizes = new Map();
  for (const i of dots) { const r = root(bits.id[i]); sizes.set(r, (sizes.get(r) || 0) + 1); }
  const order = [...sizes].sort((a, b) => b[1] - a[1]), of = new Int32Array(w * h).fill(-1);
  const rank = new Map(order.map(([r], k) => [r, k]));
  for (const i of dots) of[i] = rank.get(root(bits.id[i]));
  // An edge dot takes the paint near by that it looks most like.
  const old = Int32Array.from(of);
  for (const i of dots) {
    if (sure[i]) continue;
    const x = i % w, y = (i - x) / w, seen = new Map();
    for (let b = Math.max(0, y - 3); b <= Math.min(h - 1, y + 3); b += 1) for (let a = Math.max(0, x - 3); a <= Math.min(w - 1, x + 3); a += 1) {
      const j = b * w + a;
      if (!sure[j] || old[j] < 0) continue;
      const e = seen.get(old[j]) || [0, 0, 0, 0], p = at(j);
      seen.set(old[j], [e[0] + p[0], e[1] + p[1], e[2] + p[2], e[3] + 1]);
    }
    // One that looks like none of them (the last thin rim of a paint) keeps what it had.
    let best = 0.9;
    for (const [z, e] of seen) { const d = apart(e.slice(0, 3).map((v) => v / e[3]), at(i)); if (d < best) { best = d; of[i] = z; } }
  }
  return { of, sure, list: order.map(([, size]) => ({ area: size })) };
}
