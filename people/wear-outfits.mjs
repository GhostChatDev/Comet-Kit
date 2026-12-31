// Our two first outfits. Each is a list of pieces on the body net, from inside to outside.
import { smooth, foldsOf } from "./cloth.mjs";
import { layOn, shell, band, block, sheetOf } from "./wear-pieces.mjs";

const { sin, cos, PI, abs, max, min } = Math;
const mix = (a, b, t) => a + (b - a) * t;

/** Rings that are plain ovals: [height, half width, front, back] with a wave of folds. */
function ovals(net, name, mat, rows, { around = 32, z = -0.008, dy = () => 0, wave = () => 0, ...more } = {}) {
  const list = rows.map(([y, rx, rf, rb, zz = z], j) => Array.from({ length: around }, (_, i) => {
    const a = (i / around) * 2 * PI, s = sin(a), c = cos(a), n = 2.3, rz = c >= 0 ? rf : rb, share = j / (rows.length - 1);
    const r = (abs(s / rx) ** n + abs(c / rz) ** n) ** (-1 / n) + wave(a, share);
    return [s * r, y + dy(a, share), zz + c * r];
  }));
  return sheetOf(net, name, mat, list, { flip: true, ...more });
}

const low = (net) => (i) => net.positions[i * 3 + 1] < net.measure.y.waist + 0.06 && net.limb[i] !== "arm" && net.limb[i] !== "hand";
// Not where the arm pulls: a scarf stays on the shoulders when an arm goes up.
const upper = (net) => (i) => net.limb[i] === "body" && !((net.verts[i].w.upperarm_l || 0) + (net.verts[i].w.upperarm_r || 0) > 0.12) && net.positions[i * 3 + 1] > net.measure.y.waist && net.positions[i * 3 + 1] < net.measure.y.chin - 0.02;

function trousers(net, loose, end) {
  const folds = foldsOf(net.measure);
  return shell(net, "trousers", "trousers", (k, r) => (k === "body" && r < 4) || (k === "leg" && r < end), (k, r) => {
    if (k === "body") return 0.008;
    return max(0.004, 0.008 + 0.014 * loose * smooth(0, 3, r) - 0.017 * loose * smooth(end - 2.2, end, r));
  }, { drape: 6, least: 0.0045, fold: (k, p) => folds(k, p, loose) });
}

/** Boots: a shaft over the trousers, a foot with a toe, and a thick sole of its own. */
function boots(net, top, shaft) {
  const folds = foldsOf(net.measure);
  return shell(net, "boots", "boots", (k, r) => (k === "leg" && r > top) || k === "foot", (k, r, p, n) => {
    if (k === "foot" || p[1] < 0.03) return n[1] < -0.55 ? 0.004 : 0.007 + 0.006 * smooth(0.05, 0.02, p[1]) * (1 - abs(n[1]));
    return shaft + 0.004 * smooth(top + 1.2, top, r);
  }, { drape: 3, least: 0.004, fold: (k, p) => folds("foot", p), halves: true });
}

/** The sole: the outline of the boot itself seen from below, a little wider and with an edge. */
function sole(net, boot, side) {
  const P = net.positions, N = net.calm, list = [];
  boot.ids.forEach((v, i) => { const p = [0, 1, 2].map((k) => P[v * 3 + k] + N[v * 3 + k] * boot.off[i]); if (p[1] < 0.045 && p[0] * side > 0) list.push([p[0], p[2]]); });
  list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (l) => { const h = []; for (const p of l) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const hull = [...half(list), ...half([...list].reverse())], count = 18, long = [0];
  hull.forEach((p, i) => { const q = hull[(i + 1) % hull.length]; long.push(long[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); });
  const line = Array.from({ length: count }, (_, n) => { const d = (n / count) * long[hull.length]; let i = 0; while (long[i + 1] < d) i += 1; const a = hull[i], b = hull[(i + 1) % hull.length], t = (d - long[i]) / (long[i + 1] - long[i]); return [mix(a[0], b[0], t), mix(a[1], b[1], t)]; });
  const mid = line.reduce((s, p) => [s[0] + p[0] / count, s[1] + p[1] / count], [0, 0]), tip = max(...line.map((p) => p[1]));
  const ring = (y, g) => line.map((p) => [mix(mid[0], p[0], g), y + 0.002 * smooth(tip - 0.05, tip, p[1]), mix(mid[1], p[1], 1 + (g - 1) * (g < 0.5 ? 1 : 0.5))]);
  const foots = (i) => net.limb[i] === "foot" && P[i * 3] * side > 0;
  return sheetOf(net, `sole${side}`, "trim", [ring(0.026, 0.8), ring(0.022, 1.05), ring(0.0, 1.03), ring(0.0005, 0.02)], { strip: [0.76, 0.99], turns: 6, allow: foots, vs: [0.45, 0.55, 0.9, 1] });
}

/** Skirts, belts and scarves lie on the cloth below them, each on what came before. */
function dress(net, pieces, names) {
  const shells = pieces.filter((p) => p.off && p.name !== "boots");
  names.forEach((n, i) => layOn(net, pieces.find((p) => p.name === n), shells, 0.007 + (n === "belt" || n === "sash" ? 0.005 : 0)));
}

/** A field jacket with a big scarf, a belt with pouches, cargo trousers and boots. */
export function ranger(net) {
  const { y, w, s } = net.measure, P = net.field.parts, T = P.torsoAt, folds = foldsOf(net.measure), out = [];
  out.push(trousers(net, 1, 10), boots(net, 9.01, 0.012));
  out.push(shell(net, "jacket", "top", (k, r) => (k === "body" && r > 3 && r < 12) || (k === "arm" && r < 11), (k, r, p) => {
    if (k === "arm") return 0.013 + 0.006 * smooth(1, 4, r) + 0.006 * smooth(6, 9, r) - 0.018 * smooth(9.4, 11, r);
    return 0.014 + 0.02 * smooth(y.chest, y.waist + 0.05, p[1]) - 0.026 * smooth(y.waist + 0.055, y.waist, p[1]) - 0.009 * smooth(y.shoulder, y.neck, p[1]);
  }, { drape: 26, least: 0.008, fold: folds }));
  const fold = (a, k) => 0.0022 * k * sin(a * 9 + 1.2 * sin(a * 2)) * (0.4 + 0.6 * k);
  out.push(ovals(net, "tail", "trim", [
    [y.waist + 0.01, w.waist + 0.02, w.belly + 0.02, w.back * 0.85 + 0.02], [y.waist - 0.03 * s, w.waist * 1.12 + 0.028, w.belly + 0.028, w.back * 0.95 + 0.026],
    [y.hip + 0.045 * s, w.hip + 0.03, w.belly + 0.036, w.back * 1.12 + 0.036], [y.hip + 0.012 * s, w.hip + 0.03, w.belly + 0.038, w.back * 1.1 + 0.036],
    [y.hip - 0.028 * s, w.hip + 0.031, w.belly + 0.04, w.back * 1.1 + 0.038], [y.hip - 0.028 * s, w.hip + 0.022, w.belly + 0.03, w.back * 1.1 + 0.03],
  ], { wave: fold, strip: [0.5, 0.75], turns: 4, allow: low(net), vs: [0, 0.2, 0.55, 0.8, 0.97, 1], dy: (a, k) => -0.02 * k * k * max(0, -cos(a)) }));
  const t = (h) => T(y.waist + h);
  out.push(band(net, "belt", "trim", P.torso, [[t(0.026), 0.012], [t(0.026), 0.029], [t(-0.014), 0.031], [t(-0.014), 0.012]], { around: 30, strip: [0, 0.22], turns: 5, allow: low(net), vs: [0, 0.1, 0.9, 1] }));
  const front = (deg, h, grow) => { const q = P.torso.surface(t(h), (deg * PI) / 180, grow); return [q.p, [q.p[0] - q.o[0], 0, q.p[2] - q.o[2]]]; };
  const pouch = (deg, size, h = -0.03) => { const [c, f] = front(deg, h, 0.043); out.push(block(net, `pouch${deg}`, "trim", c, size, f, { strip: [0, 0.22], allow: low(net) })); };
  pouch(58, [0.033, 0.036, 0.018]); pouch(-64, [0.026, 0.042, 0.017]); pouch(-108, [0.036, 0.036, 0.02]);
  const [bc, bf] = front(0, 0.006, 0.034); out.push(block(net, "buckle", "trim", bc, [0.024, 0.021, 0.004], bf, { strip: [0.76, 0.99], allow: low(net) }));
  const n = w.neck, drop = (a, k) => -0.032 * k * max(0, cos(a)) ** 2 + 0.012 * abs(sin(a)) * (1 - k);
  out.push(ovals(net, "scarf", "trim", [
    [y.neck + 0.018, n * 1.02, n * 1.0, n * 1.0], [y.neck + 0.034, n * 1.22, n * 1.3, n * 1.2], [y.neck + 0.024, n * 1.52, n * 1.66, n * 1.42], [y.neck - 0.002, n * 1.68, n * 1.86, n * 1.55],
    [y.neck - 0.014, n * 1.58, n * 1.72, n * 1.46], [y.neck - 0.02, n * 1.86, n * 2.0, n * 1.66], [y.neck - 0.044, n * 2.08, n * 2.16, n * 1.8], [y.neck - 0.066, n * 2.0, n * 2.05, n * 1.72], [y.neck - 0.07, n * 1.6, n * 1.6, n * 1.4],
  ].map(([h, rx, f, k]) => [y.neck + (h - y.neck) * 0.72, n + (rx - n) * 0.56, n + (f - n) * 0.6, n + (k - n) * 0.56]), { around: 32, z: -0.012, wave: (a, k) => 0.0035 * sin(a * 5 + k * 7) + 0.002 * sin(a * 11 - k * 9), dy: (a, k) => drop(a, k) + 0.005 * sin(a * 3 + k * 5), strip: [0.25, 0.5], turns: 3, allow: upper(net) }));
  out.push(sole(net, out[1], 1), sole(net, out[1], -1));
  dress(net, out, ["tail", "belt", "scarf"]);
  return { name: "ranger", pieces: out, skinFrom: 10, neckFrom: 11 };
}

/** A wrapped tunic with a skirt, a wide sash, bare forearms with wraps, slim trousers and soft boots. */
export function courier(net) {
  const { y, w, s } = net.measure, P = net.field.parts, T = P.torsoAt, folds = foldsOf(net.measure), out = [];
  out.push(trousers(net, 0.55, 9), boots(net, 8.01, 0.009));
  out.push(shell(net, "tunic", "top", (k, r) => (k === "body" && r > 3 && r < 12) || (k === "arm" && r < 4), (k, r, p) => {
    if (k === "arm") return 0.011 + 0.018 * smooth(0.5, 4, r);
    return 0.012 + 0.019 * smooth(y.chest, y.waist + 0.07, p[1]) - 0.024 * smooth(y.waist + 0.075, y.waist + 0.03, p[1]) - 0.007 * smooth(y.shoulder, y.neck, p[1]);
  }, { drape: 26, least: 0.008, fold: folds }));
  const fold = (a, k) => k * (0.011 * sin(a * 8 + 1.5 * sin(a)) + 0.005 * sin(a * 17 + 2));
  const r = (h, rx, f, b) => [h, rx, f, b];
  out.push(ovals(net, "skirt", "trim", [
    r(y.waist + 0.01, w.waist + 0.018, w.belly + 0.018, w.back * 0.85 + 0.018), r(y.waist - 0.035 * s, w.waist * 1.14 + 0.026, w.belly + 0.028, w.back * 0.96 + 0.026),
    r(y.hip + 0.03 * s, w.hip + 0.034, w.belly + 0.04, w.back * 1.14 + 0.04), r(y.crotch + 0.04 * s, w.hip + 0.048, w.belly + 0.05, w.back * 1.12 + 0.046),
    r(y.crotch - 0.05 * s, w.hip + 0.062, w.belly + 0.066, w.back * 1.12 + 0.05), r(y.crotch - 0.13 * s, w.hip + 0.074, w.belly + 0.08, w.back * 1.12 + 0.056), r(y.crotch - 0.13 * s, w.hip + 0.062, w.belly + 0.068, w.back * 1.12 + 0.044),
  ], { around: 40, wave: fold, strip: [0.5, 0.75], turns: 5, allow: low(net), vs: [0, 0.14, 0.4, 0.62, 0.82, 0.98, 1], dy: (a, k) => 0.03 * k * k * max(0, sin(a + 0.6)) - 0.02 * k }));
  const t = (h) => (a) => T(y.waist + h + 0.012 * sin(a));
  out.push(band(net, "sash", "trim", P.torso, [[t(0.05), 0.012], [t(0.05), 0.026], [t(0.03), 0.033], [t(0.008), 0.03], [t(-0.012), 0.034], [t(-0.034), 0.03], [t(-0.034), 0.014]], { around: 32, wave: (a, k) => 0.0016 * sin(a * 6 + k * 20), strip: [0.25, 0.5], turns: 3, allow: low(net), vs: [0, 0.08, 0.3, 0.5, 0.7, 0.92, 1] }));
  // The two loose ends of the sash hang from a knot on the hip.
  const q = P.torso.surface(T(y.waist), 0.75, 0.044).p, face = [q[0], 0, q[2]];
  out.push(block(net, "knot", "trim", q, [0.026, 0.024, 0.016], face, { strip: [0.25, 0.5], allow: low(net) }));
  for (const [k, long, side] of [[0, 0.25, -0.012], [1, 0.19, 0.022]]) {
    const rows = [...Array(7)].map((_, j) => { const u = j / 6; return [-1, 0, 1].map((v) => [q[0] + side + 0.02 * u * (1 + k) + v * (0.013 + 0.012 * u), q[1] - 0.012 - long * s * u, q[2] + 0.004 + 0.016 * u + 0.008 * sin(u * 7 + k * 2) + (v ? 0 : 0.004) - v * 0.008]); });
    out.push({ ...sheetOf(net, `end${k}`, "trim", rows, { closed: false, strip: [0.25, 0.5], turns: 0.4, allow: low(net), flip: true }), both: true });
  }
  const n = w.neck;
  out.push(ovals(net, "collar", "trim", [
    [y.neck - 0.012, n * 1.3, n * 1.25, n * 1.22], [y.neck - 0.004, n * 1.42, n * 1.4, n * 1.32], [y.neck - 0.026, n * 1.72, n * 1.72, n * 1.5], [y.neck - 0.044, n * 1.98, n * 1.9, n * 1.62], [y.neck - 0.048, n * 1.6, n * 1.6, n * 1.4],
  ], { around: 30, z: -0.012, dy: (a, k) => -0.05 * max(0, cos(a)) ** 3 * (0.6 + 0.4 * k) + 0.008 * abs(sin(a)), strip: [0.25, 0.5], turns: 3, allow: upper(net) }));
  for (const side of [1, -1]) {
    const mine = (i) => ["arm", "hand"].includes(net.limb[i]) && net.positions[i * 3] * side > 0;
    out.push(band(net, `wrap${side}`, "trim", P.arm, [[1.3, 0.001], [1.3, 0.007], [1.42, 0.0085], [1.44, 0.006], [1.56, 0.0085], [1.58, 0.006], [1.7, 0.0085], [1.72, 0.006], [1.84, 0.008], [1.86, 0.001]], { around: 16, side, strip: [0, 0.22], turns: 2, allow: mine }));
  }
  out.push(sole(net, out[1], 1), sole(net, out[1], -1));
  dress(net, out, ["skirt", "sash", "collar"]);
  return { name: "courier", pieces: out, skinFrom: 3, neckFrom: 11 };
}
