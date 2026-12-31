// Zones of one paint in the thing. Shade is told from paint by its edge: shade changes slowly, paint at once.
import { calm, features, groups, spread } from "./find.mjs";

/** Zones of one paint each: { of (zone of each dot, -1 outside), list: [{ area }] }, the biggest first. */
export function findZones(picture, { mask, area, table }) {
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
  if (table) return smallOnes(joinShade({ of, sure, count: order.length }, at, apart, w, h), at, area, w, h);
  return { of, sure, list: order.map(([, size]) => ({ area: size })) };
}

/**
 * A phone photo has more contrast than the light had, so deep shade gets a tint of its own and looks like another paint.
 * Its border gives it away: paint changes within two dots, shade slowly. Touching zones of one hue with a slow border join.
 */
function joinShade({ of, sure, count }, at, apart, w, h) {
  const sum = Array.from({ length: count }, () => [0, 0, 0, 0]), into = sum.map((_, i) => i), rim = sum.map(() => 0), root = (i) => { while (into[i] !== i) i = into[i]; return i; };
  for (let i = 0; i < w * h; i += 1) if (of[i] >= 0) { const p = at(i), s = sum[of[i]]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3] += 1; if ([1, -1, w, -w].some((d) => of[i + d] < 0)) rim[of[i]] += 1; }
  const mean = sum.map((s) => s.slice(0, 3).map((v) => v / (s[3] || 1))), hue = ([r, g]) => Math.atan2(g - 1 / 3, r - 1 / 3), strong = ([r, g]) => Math.hypot(r - 1 / 3, g - 1 / 3);
  const border = new Map(), all = sum.reduce((s, v) => s + v[3], 0);
  for (let y = 3; y < h - 3; y += 1) for (let x = 3; x < w - 3; x += 1) for (const step of [1, w]) {
    const i = y * w + x, a = of[i], b = of[i + step];
    if (a < 0 || b < 0 || a === b || of[i - 2 * step] !== a || of[i + 3 * step] !== b) continue;
    const key = Math.min(a, b) * count + Math.max(a, b);
    if (!border.has(key)) border.set(key, []);
    border.get(key).push(apart(at(i - step), at(i + 2 * step)));
  }
  for (const [key, list] of border) {
    const a = Math.floor(key / count), b = key % count, turn = Math.abs(((hue(mean[a]) - hue(mean[b]) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
    list.sort((p, q) => p - q);
    const far = apart(mean[a], mean[b]), step = list[list.length >> 1] / far, tint = Math.hypot(mean[a][0] - mean[b][0], mean[a][1] - mean[b][1]);
    const less = sum[a][3] < sum[b][3] ? a : b, part = sum[less][3] / all;
    // A small one could join two paints that only meet at it, so it needs another reason: it is nearly the same paint (the
    // sharp shadow of a post), or a sliver on the outline where the table shines into the edge.
    const one = part < 0.008 ? turn < 0.2 && (far < 0.8 || (far < 2.2 && rim[less] > sum[less][3] * 0.14)) : (step < 0.45 && turn < 0.6) || (step < 0.75 && turn < 0.15 && tint < 0.115) || (part < 0.02 && far < 0.8 && turn < 0.2);
    if (list.length >= (part < 0.008 ? 3 : 5) && one && Math.min(strong(mean[a]), strong(mean[b])) > 0.06) { const [p, q] = [root(a), root(b)]; if (p !== q) into[Math.max(p, q)] = Math.min(p, q); }
  }
  const size = new Map();
  for (let i = 0; i < w * h; i += 1) if (of[i] >= 0) { of[i] = root(of[i]); size.set(of[i], (size.get(of[i]) || 0) + 1); }
  const order = [...size].sort((a, b) => b[1] - a[1]), rank = new Map(order.map(([r], k) => [r, k]));
  for (let i = 0; i < w * h; i += 1) if (of[i] >= 0) of[i] = rank.get(of[i]);
  return { of, sure, list: order.map(([, area]) => ({ area })) };
}

/**
 * A lens spreads the edge between two paints over a few dots, and the bright paint tints them all: a small dark eye would
 * shrink to a ragged core. In plain light the edge lies half way, so round a small spot each dot goes to the nearer light.
 */
function smallOnes(zones, at, area, w, h) {
  const { of, list } = zones, light = (i) => { const [r, g, l] = at(i), sum = Math.exp(l) * 3; return [r * sum, g * sum, (1 - r - g) * sum]; };
  const mean = (dots) => dots.map(light).reduce((s, p) => s.map((v, k) => v + p[k] / dots.length), [0, 0, 0]), gap = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));
  list.forEach((zone, z) => {
    if (z === 0 || zone.area > area * 0.012 || zone.area < 12) return;
    const own = [], box = [w, h, 0, 0], round = new Map();
    of.forEach((v, i) => { if (v === z) { const x = i % w, y = (i - x) / w; own.push(i); box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); } });
    const [x0, y0, x1, y1] = [Math.max(1, box[0] - 5), Math.max(1, box[1] - 5), Math.min(w - 2, box[2] + 5), Math.min(h - 2, box[3] + 5)];
    for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) { const i = y * w + x, v = of[i]; if (v !== z) { if (!round.has(v)) round.set(v, []); round.get(v).push(i); } }
    const [[near, dots]] = [...round].sort((a, b) => b[1].length - a[1].length);
    if (near < 0 || round.has(-1) || dots.length < own.length) return;
    const wide = mean(dots), core = mean(own.sort((a, b) => gap(light(b), wide) - gap(light(a), wide)).slice(0, Math.ceil(own.length / 2)));
    if (gap(core, wide) < 0.4 * Math.hypot(...wide)) return;
    const mine = (i) => gap(light(i), core) < gap(light(i), wide), todo = own.filter(mine), had = new Set(todo);
    for (const i of own) of[i] = near;
    for (const i of todo) { of[i] = z; for (const j of [i - 1, i + 1, i - w, i + w]) { const x = j % w, y = (j - x) / w; if (!had.has(j) && of[j] === near && x >= x0 && x <= x1 && y >= y0 && y <= y1 && mine(j)) { had.add(j); todo.push(j); } } }
  });
  const count = list.map(() => 0);
  for (const v of of) if (v >= 0) count[v] += 1;
  return { ...zones, list: count.map((n) => ({ area: n })) };
}
