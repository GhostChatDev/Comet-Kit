// How well does the model match the picture? Measured, side by side, never only one number:
// outline, colour and light. The light of the picture is worked out first, so that shade is not taken for paint.
import { solve, LINEAR } from "./find.mjs";
import { toScreen } from "./look.mjs";

/** CIE Lab of linear light. */
export function labOf([r, g, b]) {
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/**
 * The light in the picture: brightness = ambient + (right, up, toward) of each dot's normal, times how open it is.
 * `paints` = linear colours by mark (0 = the first part). Returns { light, paints } with the paints made better too.
 */
export function lightOf(picture, seen, thing, count) {
  const dots = [];
  for (let i = 0; i < seen.w * seen.h; i += 1) if (seen.net[i] >= 0 && thing.mask[i] && seen.open[i] > 0.25) dots.push(i);
  const lum = (i) => 0.2126 * LINEAR[picture.rgba[i * 4]] + 0.7152 * LINEAR[picture.rgba[i * 4 + 1]] + 0.0722 * LINEAR[picture.rgba[i * 4 + 2]];
  const zone = (i) => seen.zone[i];
  let scale = new Float64Array(count).fill(0), light = [0.4, 0, 0.3, 0.4];
  const many = new Float64Array(count);
  for (const i of dots) { scale[zone(i)] += lum(i); many[zone(i)] += 1; }
  scale = scale.map((v, k) => (many[k] ? v / many[k] / 0.7 : 0.5));
  const bright = (i) => Math.max(0.05, light[0] + light[1] * seen.nrm[i * 3] + light[2] * seen.nrm[i * 3 + 1] + light[3] * seen.nrm[i * 3 + 2]) * (0.45 + 0.55 * seen.open[i]);
  for (let round = 0; round < 6; round += 1) {
    const m = Array.from({ length: 4 }, () => new Array(5).fill(0));
    for (const i of dots) {
      const s = Math.max(0.02, scale[zone(i)]), k = 0.45 + 0.55 * seen.open[i], want = lum(i) / s, err = round ? want - bright(i) : 0;
      // A highlight or a cast shadow is not what this light can say, so far-off dots lose their say.
      const say = 1 / (1 + (err / 0.15) ** 2), v = [k, k * seen.nrm[i * 3], k * seen.nrm[i * 3 + 1], k * seen.nrm[i * 3 + 2]];
      for (let a = 0; a < 4; a += 1) { for (let b = 0; b < 4; b += 1) m[a][b] += say * v[a] * v[b]; m[a][4] += say * v[a] * want; }
    }
    for (let a = 0; a < 4; a += 1) m[a][a] += dots.length * 0.002;
    light = solve(m);
    // Fully lit means 1, so a paint is the colour of the thing in full light.
    const top = light[0] + Math.hypot(light[1], light[2], light[3]);
    light = light.map((v) => v / (top || 1));
    const up = new Float64Array(count), low = new Float64Array(count);
    for (const i of dots) { const b = bright(i), say = 1 / (1 + ((lum(i) / Math.max(0.02, scale[zone(i)]) - b) / 0.15) ** 2); up[zone(i)] += say * lum(i) * b; low[zone(i)] += say * b * b; }
    scale = scale.map((v, k) => (low[k] ? up[k] / low[k] : v));
  }
  const paints = Array.from({ length: count }, () => [0, 0, 0, 0]);
  for (const i of dots) { const b = bright(i), p = paints[zone(i)], say = 1 / (1 + ((lum(i) / Math.max(0.02, scale[zone(i)]) - b) / 0.15) ** 2); for (let k = 0; k < 3; k += 1) p[k] += say * LINEAR[picture.rgba[i * 4 + k]] * b; p[3] += say * b * b; }
  // A paint is at most a little brighter than the brightest place where it is seen: beyond that the light was read wrongly.
  const seenLum = Array.from({ length: count }, () => []);
  for (const i of dots) seenLum[zone(i)].push(lum(i));
  return { bright, light, paints: paints.map((p, k) => {
    if (!p[3]) return null;
    const rgb = p.slice(0, 3).map((v) => v / p[3]), most = seenLum[k].sort((a, b) => a - b)[Math.floor(seenLum[k].length * 0.9)] * 1.12;
    const s = Math.min(1, most / (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] || 1));
    return rgb.map((v) => Math.min(1, v * s));
  }) };
}

// Mean distance (in dots) from the rim of one mask to the rim of the other.
function rimGap(a, b, w, h) {
  const rim = (m) => { const out = []; for (let i = w; i < w * h - w; i += 1) if (m[i] && (!m[i - 1] || !m[i + 1] || !m[i - w] || !m[i + w])) out.push(i); return out; };
  const p = rim(a), far = new Float32Array(w * h).fill(1e6);
  for (const i of rim(b)) far[i] = 0;
  const pass = (i, dirs) => { for (const [o, c] of dirs) far[i] = Math.min(far[i], (far[i + o] ?? 1e6) + c); };
  for (let i = 0; i < w * h; i += 1) pass(i, [[-1, 1], [-w, 1], [-w - 1, 1.414], [1 - w, 1.414]]);
  for (let i = w * h - 1; i >= 0; i -= 1) pass(i, [[1, 1], [w, 1], [w + 1, 1.414], [w - 1, 1.414]]);
  return p.reduce((s, i) => s + Math.min(20, far[i]), 0) / (p.length || 1);
}

// The grain of the camera is not form: each dot takes the mean of those round it, inside both masks.
function calmLight(list, a, b, w, h) {
  const old = Float32Array.from(list);
  for (let i = 0; i < w * h; i += 1) {
    if (!a[i] || !b[i]) continue;
    let sum = 0, n = 0;
    for (const d of [0, 1, -1, w, -w, w + 1, w - 1, 1 - w, -w - 1]) if (a[i + d] && b[i + d]) { sum += old[i + d]; n += 1; }
    list[i] = sum / n;
  }
}

/** The match in parts, each 0 to 100, and `total`. `ours` = { mask, rgb (linear, 3 a dot) }. */
export function matchOf(picture, thing, ours) {
  const { width: w, height: h } = picture;
  let both = 0, any = 0, colour = 0, light = 0;
  const lab = new Float32Array(w * h), want = new Float32Array(w * h);
  for (let i = 0; i < w * h; i += 1) {
    const a = thing.mask[i], b = ours.mask[i];
    if (!a && !b) continue;
    any += 1;
    if (!a || !b) continue;
    both += 1;
    const p = labOf([0, 1, 2].map((k) => LINEAR[picture.rgba[i * 4 + k]])), q = labOf([0, 1, 2].map((k) => ours.rgb[i * 3 + k]));
    lab[i] = q[0]; want[i] = p[0];
    colour += Math.max(0, 1 - Math.hypot(p[1] - q[1], p[2] - q[2]) / 40);
    light += Math.max(0, 1 - Math.abs(p[0] - q[0]) / 30);
  }
  calmLight(lab, thing.mask, ours.mask, w, h);
  calmLight(want, thing.mask, ours.mask, w, h);
  // Form shows in how the light changes from place to place: compare the changes over a few dots.
  const reach = Math.max(2, Math.round(Math.sqrt(thing.area) / 24));
  let same = 0, sum = 1e-6;
  for (let i = 0; i < w * h; i += 1) for (const j of [i + reach, i + reach * w]) {
    if (j >= w * h || !ours.mask[i] || !thing.mask[i] || !ours.mask[j] || !thing.mask[j]) continue;
    const a = want[j] - want[i], b = lab[j] - lab[i];
    same += Math.abs(a - b); sum += Math.max(Math.abs(a), Math.abs(b), 1.5);
  }
  const overlap = both / (any || 1), size = Math.sqrt(thing.area);
  const gap = (rimGap(thing.mask, ours.mask, w, h) + rimGap(ours.mask, thing.mask, w, h)) / 2 / size;
  const parts = {
    outline: 50 * Math.max(0, (overlap - 0.5) / 0.5) + 50 * Math.exp(-gap * 40),
    colour: (100 * colour) / (any || 1),
    light: (100 * light) / (any || 1),
    form: 100 * Math.max(0, 1 - same / sum) * overlap,
  };
  const round = (v) => Math.round(v * 10) / 10;
  return { total: round(0.4 * parts.outline + 0.25 * parts.colour + 0.15 * parts.light + 0.2 * parts.form), ...Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, round(v)])), overlap: round(overlap * 100) };
}

/** Our picture of the model in the light that was found: { mask, rgb } linear. */
export function lit(seen, light, paints) {
  const rgb = new Float32Array(seen.w * seen.h * 3), mask = new Uint8Array(seen.w * seen.h);
  for (let i = 0; i < mask.length; i += 1) {
    if (seen.net[i] < 0) continue;
    mask[i] = 1;
    const b = light.bright(i), p = paints[seen.zone[i]];
    for (let k = 0; k < 3; k += 1) rgb[i * 3 + k] = Math.min(1, p[k] * b);
  }
  return { mask, rgb };
}

/** Linear dots to a screen picture on a plain ground. */
export function toRgba({ mask, rgb }, ground = [238, 240, 232]) {
  const out = new Uint8Array(mask.length * 4);
  for (let i = 0; i < mask.length; i += 1) out.set([...[0, 1, 2].map((k) => (mask[i] ? toScreen(rgb[i * 3 + k]) : ground[k])), 255], i * 4);
  return out;
}
