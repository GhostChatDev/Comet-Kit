// The figure beside the picture he was made after: outline, proportions and the colours of each part, in numbers, and which part is worst.
// The picture itself stays with its owner. goalOf() turns it once into a small table of numbers; the comparison needs no more.
const { abs, max, min, round, sqrt, cbrt } = Math;

const lin = (v) => { const k = v / 255; return k <= 0.04045 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4; };
export function labOf([r, g, b]) { const [R, G, B] = [r, g, b].map(lin), f = (t) => (t > 0.008856 ? cbrt(t) : 7.787 * t + 16 / 116), x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505), y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; }
export const apart = (a, b) => { const [p, q] = [labOf(a), labOf(b)]; return sqrt((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2); };

/** What is not the white (or clear) paper that the edge of the picture can reach. */
export function maskOf({ width: w, height: h, rgba }, far = 42) {
  const back = new Uint8Array(w * h), list = [], go = (i) => { const p = i * 4; if (!back[i] && (rgba[p + 3] < 128 || 765 - rgba[p] - rgba[p + 1] - rgba[p + 2] <= far)) { back[i] = 1; list.push(i); } };
  for (let x = 0; x < w; x += 1) { go(x); go((h - 1) * w + x); } for (let y = 0; y < h; y += 1) { go(y * w); go(y * w + w - 1); }
  while (list.length) { const i = list.pop(), x = i % w; if (x) go(i - 1); if (x < w - 1) go(i + 1); if (i >= w) go(i - w); if (i < w * (h - 1)) go(i + w); }
  return back.map((v) => 1 - v);
}
/** The one figure between columns x0 and x1: its box, and for each of `rows` heights the places where it begins and ends. */
export function outlineOf({ width: w, height: h }, mask, [x0, x1] = [0, w], rows = 388) {
  let top = h, low = 0, left = x1, right = x0;
  for (let y = 0; y < h; y += 1) { let n = 0; for (let x = x0; x < x1; x += 1) n += mask[y * w + x]; if (n > 2) { top = min(top, y); low = y + 1; } }
  for (let x = x0; x < x1; x += 1) { let n = 0; for (let y = top; y < low; y += 1) n += mask[y * w + x]; if (n > 2) { left = min(left, x); right = max(right, x + 1); } }
  const high = low - top, runs = [];
  for (let r = 0; r < rows; r += 1) { const y = min(low - 1, top + Math.floor(((r + 0.5) * high) / rows)), list = []; let from = -1; for (let x = left; x <= right; x += 1) { const on = x < right && mask[y * w + x]; if (on && from < 0) from = x; if (!on && from >= 0) { if (x - from > 1) list.push([from, x]); from = -1; } } runs.push(list); }
  return { top, left, right, high, runs };
}

/** Numbers of a picture: widths are shares of the figure's height, from his middle. parts: { name: [[x, y, half width, half height], ...] } in the same shares. */
export function goalOf(picture, { columns, middle, parts, areas = {} }) {
  const mask = maskOf(picture), o = outlineOf(picture, mask, columns), mid = middle ?? (o.left + o.right) / 2, share = (x) => round(((x - mid) / o.high) * 1e4) / 1e4;
  return { rows: o.runs.map((list) => list.map(([a, b]) => [share(a), share(b)])), colours: Object.fromEntries(Object.entries(parts).map(([name, spots]) => [name, { spots, rgb: colourIn(picture, spots, (x, y) => [mid + x * o.high, o.top + y * o.high], mask) }])),
    areas: Object.fromEntries(Object.entries(areas).map(([name, spots]) => [name, { spots, span: spanIn(picture, spots, (x, y) => [mid + x * o.high, o.top + y * o.high], mask) }])) };
}
function placesIn({ width: w, height: h, rgba }, spots, to, mask) {
  const got = [];
  for (const [x, y, a, b] of spots) { const [x0, y0] = to(x - a, y - b), [x1, y1] = to(x + a, y + b); for (let v = max(0, round(y0)); v < min(h, round(y1)); v += 1) for (let u = max(0, round(x0)); u < min(w, round(x1)); u += 1) { const p = (v * w + u) * 4; if (rgba[p + 3] > 200 && (!mask || mask[v * w + u])) got.push([rgba[p], rgba[p + 1], rgba[p + 2]]); } }
  return got;
}
/** How far apart dark and light lie in a whole area: the brightness of its fifth and its ninety-fifth in a hundred. */
export function spanIn(picture, spots, to, mask) { const got = placesIn(picture, spots, to, mask).map(([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b).sort((a, b) => a - b), at = (q) => got[Math.floor(q * (got.length - 1))]; return got.length ? [round(at(0.05)), round(at(0.95))] : [0, 0]; }
/** The middle colour of some places (only where the figure is, if a mask says so), and how dark and how light it gets there (its tenth and ninetieth in a hundred). */
export function colourIn(picture, spots, to, mask = null) {
  const got = placesIn(picture, spots, to, mask);
  if (!got.length) return null;
  const at = (q) => [0, 1, 2].map((k) => got.map((c) => c[k]).sort((m, n) => m - n)[Math.floor(q * (got.length - 1))]);
  return { mid: at(0.5), dark: at(0.1), light: at(0.9) };
}

/** Where on the body a height lies, for the report: share from the top -> words. */
export const ZONES = [["hair", 0, 0.025], ["head", 0.025, 0.115], ["beard and neck", 0.115, 0.185], ["shoulders", 0.185, 0.25], ["sleeves and chest", 0.25, 0.43], ["belt and arms", 0.43, 0.53], ["coat and hands", 0.53, 0.61], ["coat", 0.61, 0.755], ["trousers", 0.755, 0.835], ["shins", 0.835, 0.915], ["boots", 0.915, 1]];
const overlap = (a, b) => { let both = 0, any = 0; const ends = [...a, ...b].flat().sort((x, y) => x - y), on = (list, x) => list.some(([p, q]) => x >= p && x < q); for (let i = 0; i + 1 < ends.length; i += 1) { const m = (ends[i] + ends[i + 1]) / 2, d = ends[i + 1] - ends[i], A = on(a, m), B = on(b, m); if (A && B) both += d; if (A || B) any += d; } return [both, any]; };
const spanOf = (list) => (list.length ? list[list.length - 1][1] - list[0][0] : 0);

/** { score, outline, proportions, colour, planes, zones, parts, worst }: each from 0 to 100, and `planes` how strong light and dark are in each whole area (1 as in the picture); `worst` is the part to mend first. ours: { picture, parts: picture of flat part colours, names }. */
export function compare(goal, picture) {
  const mask = Uint8Array.from({ length: picture.width * picture.height }, (_, i) => (picture.rgba[i * 4 + 3] > 127 ? 1 : 0)), o = outlineOf(picture, mask, undefined, goal.rows.length), mid = (o.left + o.right) / 2, n = goal.rows.length, mine = o.runs.map((list) => list.map(([a, b]) => [(a - mid) / o.high, (b - mid) / o.high]));
  let all = 0, same = 0;
  const zones = ZONES.map(([name, from, to]) => { let both = 0, any = 0, off = 0, count = 0, wider = 0; for (let r = Math.floor(from * n); r < Math.floor(to * n); r += 1) { const [p, q] = overlap(goal.rows[r], mine[r]); both += p; any += q; const d = spanOf(mine[r]) - spanOf(goal.rows[r]); off += abs(d) / max(0.05, spanOf(goal.rows[r])); wider += d; count += 1; } all += any; same += both; return { name, outline: round((1000 * both) / (any || 1)) / 10, width: round(1000 * max(0, 1 - off / count)) / 10, wider: round((wider / count) * 1800) }; });
  const parts = Object.entries(goal.colours).map(([name, { spots, rgb }]) => { const got = colourIn(picture, spots, (x, y) => [mid + x * o.high, o.top + y * o.high]); if (!got || !rgb) return { name, colour: 0, off: 99, goal: rgb?.mid, ours: null }; const off = apart(got.mid, rgb.mid) * 0.7 + (apart(got.dark, rgb.dark) + apart(got.light, rgb.light)) * 0.15; return { name, colour: round(10 * max(0, 100 - off * 2.5)) / 10, off: round(off * 10) / 10, goal: rgb.mid, ours: got.mid }; });
  const planes = Object.fromEntries(Object.entries(goal.areas || {}).map(([name, { spots, span }]) => { const [dark, light] = spanIn(picture, spots, (x, y) => [mid + x * o.high, o.top + y * o.high]); return [name, round((100 * (light - dark)) / max(4, span[1] - span[0])) / 100]; }));
  const mean = (list, key) => list.reduce((s, v) => s + v[key], 0) / list.length, outline = (100 * same) / all, proportions = mean(zones, "width"), colour = mean(parts, "colour"), score = outline * 0.4 + proportions * 0.2 + colour * 0.4, tenth = (v) => round(v * 10) / 10;
  const shape = [...zones].sort((a, b) => a.outline - b.outline)[0], paint = [...parts].sort((a, b) => a.colour - b.colour)[0];
  return { score: tenth(score), outline: tenth(outline), proportions: tenth(proportions), colour: tenth(colour), planes, zones, parts, worst: shape.outline < paint.colour ? { part: shape.name, what: "outline", points: shape.outline, wider: shape.wider } : { part: paint.name, what: "colour", points: paint.colour, goal: paint.goal, ours: paint.ours } };
}
