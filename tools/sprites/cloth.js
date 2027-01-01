// Skirts, tunics and coats give way to the legs: a corner that a thigh or a shin would come through is pushed out over it,
// and what sits on the cloth (a pocket, a patch) goes along.
const { hypot, max, min, sqrt } = Math;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], more = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const LEGS = ["l", "r"].flatMap((s) => [[`thigh_${s}`, `shin_${s}`], [`shin_${s}`, `foot_${s}`]]), BINS = 6, DEEP = 0.16;

const byPiece = (list) => { const all = new Map(); for (const c of list) { if (!all.has(c.piece)) all.set(c.piece, []); all.get(c.piece).push(c); } return all; };
const size = (own) => [0, 1, 2].map((k) => { const v = own.map((c) => c.p[k]), a = min(...v), b = max(...v); return [b - a, (a + b) / 2]; });

/** How thick each leg is along its bone, in rest: what nine of ten of its corners stay inside. */
function thickness(list, kinds, at) {
  const round = new Set([...byPiece(list)].filter(([p, own]) => { const [x, y, z] = size(own); return !kinds[p] && x[0] > 0.1 && z[0] > 0.1 && y[0] > 0.2 && Math.abs(x[1]) > 0.04 && Math.abs(x[1]) - x[0] / 2 < 0.16; }).map(([p]) => p)); // it goes round one leg; a rope, a patch or a band down the middle does not
  return LEGS.map(([a, b], leg) => {
    const line = less(at[b], at[a]), long = dot(line, line), bins = Array.from({ length: BINS }, () => []);
    for (const c of list) if (round.has(c.piece) && c.bones.some(([n]) => n === a)) { const v = less(c.p, at[a]), t = dot(v, line) / long; if (t > -0.05 && t < 1.05) bins[max(0, min(BINS - 1, Math.floor(t * BINS)))].push(hypot(...more(v, line, -t))); }
    const r = bins.map((l) => (l.length ? l.sort((x, y) => x - y)[Math.floor(l.length * 0.9)] : 0)), most = max(...r);
    return r.map((v) => v || most * 0.8 || (leg % 2 ? 0.05 : 0.075));
  });
}

/** Small things on the cloth take the bones of the cloth under them and remember the spot they sit on: a stiff thing one spot, a soft one a spot for every corner. */
export function ride(corners, kinds, hips) {
  const skirt = corners.filter((c) => kinds[c.piece] === "skirt");
  if (!skirt.length) return;
  const near = (p) => skirt.map((c) => [hypot(...less(c.p, p)), c]).reduce((a, b) => (b[0] < a[0] ? b : a));
  for (const [piece, own] of byPiece(corners)) {
    const [x, y, z] = size(own), middle = [x[1], y[1], z[1]];
    if (kinds[piece] || middle[1] > hips - 0.06 || !own.every((c) => c.bones.every(([b]) => /^(hips|thigh_|shin_)/.test(b)))) continue;
    if (own.every((c) => c.bones.length === 1 && c.bones[0][0] === "hips")) { // stiff: all of it follows one spot
      const [far, spot] = near(middle);
      if (max(x[0], y[0], z[0]) < 0.2 && far < 0.09) for (const c of own) { c.bones = spot.bones.map((b) => [...b]); c.rides = spot; }
    } else if (min(x[0], z[0]) < 0.1 || Math.abs(x[1]) < 0.04 || Math.abs(x[1]) - x[0] / 2 > 0.16) { // soft: a rope, a seam, a band
      const spots = own.map((c) => near(c.p));
      if (max(...spots.map(([far]) => far)) < 0.09) own.forEach((c, i) => { c.rides = spots[i][1]; c.bones = c.rides.bones.map((b) => [...b]); });
    }
  }
}

/** Returns push(where, place): moves the cloth in `where` off the legs; place(name, p) is where a rest point of that bone is now, turn(p) turns a direction with the hips. */
export function giveWay(list, kinds, at) {
  const cloth = list.map((c, i) => [i, c]).filter(([, c]) => kinds[c.piece] === "skirt" || c.rides);
  if (!cloth.length) return () => {};
  const thick = thickness(list, kinds, at), z = at.hips[2], front = new Set([...byPiece(cloth.map(([, c]) => c))].filter(([, own]) => min(...own.map((c) => c.p[2])) > z).map(([p]) => p)); // an apron lies over the skirt
  const own = cloth.map(([i, c]) => { const p = c.rides?.p || c.p, out = [p[0], 0, p[2] - z], r = hypot(...out) || 1; return { i, p: c.rides?.p, bones: (c.rides || c).bones, out: out.map((v) => v / r), loose: 0.006 + max(0, min(0.035, (r - 0.13) * 0.35)) + (front.has(c.piece) ? 0.012 : 0) }; });
  return (where, place, turn) => {
    const legs = LEGS.map(([a, b], n) => { const from = place(a, at[a]), line = less(place(a, at[b]), from); return { from, line, long: dot(line, line), r: thick[n] }; });
    for (const c of own) {
      let x = c.p ? c.bones.reduce((s, [b, k]) => more(s, place(b, c.p), k), [0, 0, 0]) : [where[c.i * 3], where[c.i * 3 + 1], where[c.i * 3 + 2]];
      const first = x, out = turn(c.out);
      for (const { from, line, long, r } of legs) {
        const v = less(x, from), t = dot(v, line) / long; if (t < 0.04 || t > 1.12) continue;
        const f = max(0, min(BINS - 1, t * BINS - 0.5)), lo = Math.floor(f), R = r[lo] + (r[min(BINS - 1, lo + 1)] - r[lo]) * (f - lo) + c.loose;
        let d = more(out, line, -dot(out, line) / long); const l = hypot(...d); if (l < 0.15) continue; d = d.map((k) => k / l);
        const side = more(v, line, -t), in_ = dot(side, d), wide = dot(side, side) - in_ * in_; if (wide >= R * R) continue;
        const need = sqrt(R * R - wide) - in_; if (need <= 0 || need > DEEP + R) continue;
        x = more(x, d, need * min(1, (t - 0.04) / 0.12) * min(1, (1.12 - t) / 0.12));
      }
      if (x !== first) for (let k = 0; k < 3; k += 1) where[c.i * 3 + k] += x[k] - first[k];
    }
  };
}
