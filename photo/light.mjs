// The light in a picture, worked out from the forms: one lamp from somewhere, soft light from all round (more from
// above), the shadow the thing throws on itself, and a glint. Ten numbers for the whole picture, no more, so the
// light can never make up for a wrong form.
import { LINEAR, solve } from "./find.mjs";
import { fill } from "./look.mjs";
import { viewOf } from "./solid.mjs";

const MAP = 170; // dots of the shadow map, each way
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** How much of the lamp reaches each dot, 0..1: the nets are drawn once more, seen from the lamp. A `wide` lamp makes soft edges. */
function shadowOf(cast, spots, d, nrm, wide = 1) {
  const a = unit(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), b = cross(d, a);
  const lo = [1e9, 1e9], hi = [-1e9, -1e9], put = (p, i) => [p[i] * a[0] + p[i + 1] * a[1] + p[i + 2] * a[2], p[i] * b[0] + p[i + 1] * b[1] + p[i + 2] * b[2], p[i] * d[0] + p[i + 1] * d[1] + p[i + 2] * d[2]];
  const turned = cast.map((net) => { const out = new Float32Array(net.pos.length); for (let i = 0; i < out.length; i += 3) { const q = put(net.pos, i); out.set(q, i); for (const k of [0, 1]) { lo[k] = Math.min(lo[k], q[k]); hi[k] = Math.max(hi[k], q[k]); } } return { idx: net.idx, pos: out }; });
  const s = (MAP - 4) / Math.max(hi[0] - lo[0], hi[1] - lo[1]);
  const map = fill(turned, MAP, MAP, (net, i) => [(net.pos[i * 3] - lo[0]) * s + 2, (net.pos[i * 3 + 1] - lo[1]) * s + 2, net.pos[i * 3 + 2]]);
  return (i) => {
    // Asked a little above the surface, and with soft steps, or the coarse map puts speckles on it.
    const up = [0, 1, 2].map((k) => spots[i * 3 + k] + nrm[i * 3 + k] * 1.3), q = put(up, 0), x = (q[0] - lo[0]) * s + 1.5, y = (q[1] - lo[1]) * s + 1.5, x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0;
    let free = 0;
    for (let v = -1; v <= 2; v += 1) for (let u = -1; u <= 2; u += 1) {
      const say = (u === -1 ? 1 - tx : u === 2 ? tx : 1) * (v === -1 ? 1 - ty : v === 2 ? ty : 1), at = Math.max(0, Math.min(MAP - 1, y0 + Math.round((v - 0.5) * wide + 0.5))) * MAP + Math.max(0, Math.min(MAP - 1, x0 + Math.round((u - 0.5) * wide + 0.5))), over = map.deep[at] - q[2];
      free += say * (over > 0.6 ? Math.max(0, 1 - (over - 0.6) / 1.6) : 1);
    }
    return free / 9;
  };
}

/**
 * `seen` from seenFrom() with `zone` = the paint of each dot, 0..count-1. Returns { bright(i), glint(i), paints, lamp }:
 * a dot of ours is paint * bright + glint, and a paint is the colour of the thing in full light.
 */
export function lightOf(picture, seen, thing, count, recipe, nets, near) {
  // How far a dot may be off before it loses its say: little while the form is soft and rough, more once it is exact.
  const trust = near?.trust ?? (recipe.parts[0].form === "turn" ? 0.45 : 0.12);
  const { rgba } = picture, view = viewOf(recipe), { w, nrm, open, zone } = seen, all = [];
  for (let i = 0; i < seen.net.length; i += 1) if (seen.net[i] >= 0 && thing.mask[i]) all.push(i);
  // Everything as the camera has it: right, up, toward.
  const cast = nets.map((net) => { const pos = new Float32Array(net.pos.length); for (let i = 0; i < pos.length; i += 3) pos.set(view.place(net.pos[i], net.pos[i + 1], net.pos[i + 2]), i); return { idx: net.idx, pos }; });
  const spots = new Float32Array(seen.net.length * 3);
  const locate = (i) => { const k = view.far ? 1 - seen.deep[i] / view.far : 1; spots[i * 3] = (seen.x0 + ((i % w) + 0.5) / seen.scale) * k; spots[i * 3 + 1] = (seen.v1 - (Math.floor(i / w) + 0.5) / seen.scale - 50) * k; spots[i * 3 + 2] = seen.deep[i]; };
  all.forEach(locate);
  const fixed = near?.paints; // everything about the light is known: only the form has changed
  const few = all.filter((_, k) => k % Math.max(1, Math.floor(all.length / 1500)) === 0);

  /** The best strengths for a lamp at d: { err, f, scale }. */
  const fit = (dots, d, shade, power, rounds = 4) => {
    const half = unit([d[0], d[1], d[2] + 1]);
    const parts = dots.map((i) => {
      const a = nrm[i * 3], b = nrm[i * 3 + 1], c = nrm[i * 3 + 2], free = shade ? shade(i) : 1;
      return [1, b, free * Math.max(0, a * d[0] + b * d[1] + c * d[2]), power ? free * Math.max(0, a * half[0] + b * half[1] + c * half[2]) ** power : 0, open[i] - 1];
    });
    // Red, green and blue one by one: shade takes the same share of each, a glint adds the same light to each. That
    // tells a white shine on orange from a surface that looks to the lamp.
    const want = dots.flatMap((i) => [LINEAR[rgba[i * 4]], LINEAR[rgba[i * 4 + 1]], LINEAR[rgba[i * 4 + 2]]]), slot = dots.flatMap((i) => [zone[i] * 3, zone[i] * 3 + 1, zone[i] * 3 + 2]);
    let scale = new Float64Array(count * 3), many = new Float64Array(count * 3), f = [0.4, 0.05, 0.6, 0, 0], err = 0;
    want.forEach((v, k) => { scale[slot[k]] += v; many[slot[k]] += 1; });
    scale = scale.map((v, k) => (many[k] ? v / many[k] / 0.7 : 0.5));
    const use = power ? [0, 1, 2, 4, 3] : [0, 1, 2, 4], size = use.length, v = new Float64Array(size);
    const shone = (p) => p[0] * f[0] + p[1] * f[1] + p[2] * f[2] + p[4] * f[4];
    for (let round = 0; round < rounds; round += 1) {
      const m = Array.from({ length: size }, () => new Float64Array(size + 1));
      for (let k = 0; k < want.length; k += 1) {
        const p = parts[(k / 3) | 0], s = Math.max(0.01, scale[slot[k]]), off = round ? shone(p) * s + p[3] * f[3] - want[k] : 0, say = 1 / (s + 0.05) ** 2 / (1 + (off / (s + 0.05) / trust) ** 2);
        for (let a = 0; a < size; a += 1) v[a] = use[a] === 3 ? p[3] : p[use[a]] * s;
        for (let a = 0; a < size; a += 1) { for (let b = 0; b < size; b += 1) m[a][b] += say * v[a] * v[b]; m[a][size] += say * v[a] * want[k]; }
      }
      for (let a = 0; a < size; a += 1) m[a][a] *= 1.0005;
      const got = solve(m);
      f = [0, 0, 0, 0, 0];
      use.forEach((n, a) => { f[n] = got[a]; });
      // Light only adds: no strength below nothing, and the sky never takes more than the soft light has.
      const base = Math.max(0.03, f[0]);
      f = [base, Math.max(-0.6 * base, Math.min(0.6 * base, f[1])), Math.max(0, f[2]), Math.max(0, f[3]), Math.max(0, Math.min(0.8 * base, f[4]))];
      const top = f[0] + Math.max(0, f[1]) + f[2];
      f = [f[0] / top, f[1] / top, f[2] / top, f[3], f[4] / top];
      const up = new Float64Array(count * 3), low = new Float64Array(count * 3);
      for (let k = 0; k < want.length; k += 1) {
        const p = parts[(k / 3) | 0], b = shone(p), g = p[3] * f[3], z = slot[k], s = Math.max(0.01, scale[z]), say = 1 / (1 + (((want[k] - g - b * s) / (s + 0.05)) / trust) ** 2);
        up[z] += say * (want[k] - g) * b; low[z] += say * b * b;
      }
      scale = scale.map((q, k) => (low[k] ? Math.max(0.002, up[k] / low[k]) : q));
    }
    for (let k = 0; k < want.length; k += 1) { const p = parts[(k / 3) | 0], s = scale[slot[k]]; err += Math.min(0.3, Math.abs(shone(p) * s + p[3] * f[3] - want[k]) / Math.sqrt(s + 0.02)); }
    err /= want.length;
    return { err, f, scale };
  };

  // `near.still`: the lamp stays where it is, only its strength is read again.
  // Where is the lamp? All round first (or near the last answer), then with shadows, then closer and closer.
  const tries = [];
  if (near) tries.push(near.d);
  else for (let up = 5; up <= 80; up += 15) for (let round = -90; round <= 90; round += up > 60 ? 60 : 22.5) { const e = (up * Math.PI) / 180, a = (round * Math.PI) / 180; tries.push([Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]); }
  const rough = near?.still ? [] : tries.map((d) => ({ d, ...fit(few, d, null, 0, 3) })).sort((a, b) => a.err - b.err).slice(0, near ? 1 : 5);
  const full = (d, power, wide = near?.wide ?? 1) => ({ d, power, wide, ...fit(few, d, shadowOf(cast, spots, d, nrm, wide), power) });
  let best = near?.still ? { d: near.d, power: near.power, wide: near.wide } : rough.map(({ d }) => full(d, near?.power ?? 20)).sort((a, b) => a.err - b.err)[0];
  for (const step of near?.still ? [] : near ? [0.1, 0.04] : [0.25, 0.12, 0.06]) {
    const side = unit(cross([0, 1, 0.01], best.d)), up = cross(best.d, side);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const got = full(unit(best.d.map((v, k) => v + step * (a * side[k] + b * up[k]))), best.power); if (got.d[1] > 0 && got.err < best.err) best = got; } // lamps hang above
  }
  if (!near?.still) for (const power of [6, 20, 50]) { const got = full(best.d, power, best.wide); if (got.err < best.err) best = got; }

  const { d, power, wide, f, scale } = fixed ? { d: near.d, power: near.power, wide: near.wide, f: near.strength } : { ...best, ...fit(near?.still ? few : all, best.d, shadowOf(cast, spots, best.d, nrm, best.wide), best.power, near?.still ? 4 : 6) }, shade = shadowOf(cast, spots, d, nrm, wide), half = unit([d[0], d[1], d[2] + 1]);
  const bright = new Float32Array(seen.net.length), glint = new Float32Array(seen.net.length);
  for (let i = 0; i < bright.length; i += 1) {
    if (seen.net[i] < 0) continue;
    if (!thing.mask[i]) locate(i);
    const n = [nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]], free = shade(i), dot = (v) => Math.max(0, n[0] * v[0] + n[1] * v[1] + n[2] * v[2]);
    bright[i] = Math.max(0.02, f[0] + f[1] * n[1] + f[4] * (open[i] - 1)) + f[2] * free * dot(d);
    glint[i] = f[3] * free * dot(half) ** power;
  }
  if (fixed) { for (let i = 0; i < bright.length; i += 1) bright[i] *= near.over; return { bright: (i) => bright[i], glint: (i) => glint[i], lamp: near, paints: fixed }; }
  // How long the picture was exposed: no paint is whiter than white, so what is over goes to the light.
  const paints = Array.from({ length: count }, (_, z) => (all.some((i) => zone[i] === z) ? [0, 1, 2].map((k) => scale[z * 3 + k]) : null)), over = Math.max(1, ...paints.flatMap((p) => p || []).map((v) => v / 0.92));
  for (const p of paints) p?.forEach((v, k) => { p[k] = v / over; });
  for (let i = 0; i < bright.length; i += 1) bright[i] *= over;
  return { bright: (i) => bright[i], glint: (i) => glint[i], lamp: { d, power, wide, strength: f, over }, paints };
}
