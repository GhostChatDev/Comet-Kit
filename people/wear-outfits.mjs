// Our two first outfits. Each is a list of pieces on the body net, from inside to outside.
import { shell, band, block, sheetOf } from "./wear-pieces.mjs";

const { sin, cos, PI, abs, max, min, exp } = Math;
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/** Big folds, as real form: they bunch where a joint or a belt holds the cloth. */
const bunch = (y, at, wide, size, x, z) => size * exp(-(((y - at) / wide) ** 2)) * sin((y - at) * 150 + 3 * sin(x * 22 + z * 14));

/** Rings that are plain ovals: [height, half width, front, back] with a wave of folds. */
function ovals(net, name, mat, rows, { around = 32, z = -0.008, dy = () => 0, wave = () => 0, ...more } = {}) {
  const list = rows.map(([y, rx, rf, rb, zz = z], j) => Array.from({ length: around }, (_, i) => {
    const a = (i / around) * 2 * PI, s = sin(a), c = cos(a), n = 2.3, rz = c >= 0 ? rf : rb, share = j / (rows.length - 1);
    const r = (abs(s / rx) ** n + abs(c / rz) ** n) ** (-1 / n) + wave(a, share);
    return [s * r, y + dy(a, share), zz + c * r];
  }));
  return sheetOf(net, name, mat, list, { ...more });
}

const low = (net) => (i) => net.positions[i * 3 + 1] < net.measure.y.waist + 0.06 && net.limb[i] !== "arm" && net.limb[i] !== "hand";
const upper = (net) => (i) => net.limb[i] === "body" && net.positions[i * 3 + 1] > net.measure.y.waist && net.positions[i * 3 + 1] < net.measure.y.chin - 0.02;

function trousers(net, loose, end, name = "trousers") {
  const { y } = net.measure;
  return shell(net, name, name, (k, r) => (k === "body" && r < 4) || (k === "leg" && r < end), (k, r, p) => {
    if (k === "body") return 0.007;
    const knee = bunch(p[1], y.knee, 0.055, 0.0035 * loose, p[0], p[2]), foot = bunch(p[1], y.ankle + 0.2, 0.09, 0.005 * loose, p[0], p[2]);
    const full = 0.007 + 0.011 * loose * smooth(0, 3, r) - 0.013 * loose * smooth(end - 2.6, end, r);
    return max(0.004, full + (r < end - 1 ? knee + foot : 0));
  }, { drape: 6, least: 0.0045 });
}

/** Boots: a shaft over the trousers, a foot with a toe, and a thick sole of its own. */
function boots(net, top, shaft) {
  const { y, foot } = net.measure;
  return shell(net, "boots", "boots", (k, r) => (k === "leg" && r > top) || k === "foot", (k, r, p, n) => {
    if (k === "foot" || p[1] < 0.03) return n[1] < -0.55 ? 0.004 : 0.007 + 0.006 * smooth(0.05, 0.02, p[1]) * (1 - abs(n[1]));
    return shaft + bunch(p[1], y.ankle + 0.035, 0.03, 0.0028, p[0], p[2]) + 0.004 * smooth(top + 1.2, top, r);
  }, { drape: 3, least: 0.004 + foot.wide * 0 });
}

function sole(net, side) {
  const { foot, joints: { ankle } } = net.measure, L = foot.long, w = foot.wide + 0.011, x0 = ankle[0] + 0.004;
  // Outline of the sole seen from above, heel to toe, from u = 0 to 1 and back.
  const half = (u) => w * (u < 0.12 ? 0.55 + 2.5 * u : u < 0.45 ? 0.85 - 0.12 * sin(((u - 0.12) / 0.33) * PI) : u < 0.72 ? 0.85 + 0.17 * smooth(0.45, 0.72, u) : 1.02 * Math.sqrt(max(0.05, 1 - ((u - 0.72) / 0.29) ** 2)));
  const at = (u, s) => [side * (x0 + s * half(u) + 0.004), 0, ankle[2] - 0.062 * net.measure.s + u * (L * 0.98 + 0.03)];
  const line = [...Array(9)].map((_, i) => at(i / 8, 1)).concat([...Array(9)].map((_, i) => at(1 - i / 8, -1)));
  const ring = (y, g) => line.map((p) => [mix(side * x0, p[0], g), y + 0.004 * smooth(0.75, 1, (p[2] - ankle[2]) / L + 0.25), p[2]]);
  const foots = (i) => net.limb[i] === "foot" && net.positions[i * 3] * side > 0;
  return sheetOf(net, `sole${side}`, "trim", [ring(0.03, 0.9), ring(0.028, 1.02), ring(0.0, 1), ring(0.0005, 0.02)], { strip: [0.76, 0.99], turns: 6, allow: foots, vs: [0, 0.3, 0.8, 1], flip: side > 0 });
}

/** A field jacket with a big scarf, a belt with pouches, cargo trousers and boots. */
export function ranger(net) {
  const { y, w, s } = net.measure, P = net.field.parts, T = P.torsoAt, out = [];
  out.push(trousers(net, 1, 10), boots(net, 9.01, 0.012));
  out.push(shell(net, "jacket", "top", (k, r) => (k === "body" && r > 3 && r < 12) || (k === "arm" && r < 11), (k, r, p) => {
    if (k === "arm") return 0.011 + 0.004 * smooth(1, 4, r) + bunch(p[1], y.waist + 0.035, 0.06, 0.005, p[0], p[2]) - 0.007 * smooth(9.4, 11, r) + (r > 9 ? 0.0025 * sin(p[1] * 260) : 0);
    return 0.011 + 0.013 * smooth(y.chest, y.waist + 0.04, p[1]) + bunch(p[1], y.waist + 0.03, 0.05, 0.005, p[0], p[2]) - 0.008 * smooth(y.shoulder, y.neck, p[1]);
  }, { drape: 22, least: 0.007 }));
  const fold = (a, k) => 0.006 * k * sin(a * 9 + 1.2 * sin(a * 2)) * (0.4 + 0.6 * k);
  out.push(ovals(net, "tail", "trim", [
    [y.waist + 0.01, w.waist + 0.02, w.belly + 0.02, w.back * 0.85 + 0.02], [y.waist - 0.03 * s, w.waist * 1.12 + 0.028, w.belly + 0.028, w.back * 0.95 + 0.026],
    [y.hip + 0.045 * s, w.hip + 0.03, w.belly + 0.036, w.back * 1.12 + 0.036], [y.hip, w.hip + 0.04, w.belly + 0.042, w.back * 1.22 + 0.046],
    [y.crotch + 0.012 * s, w.hip + 0.046, w.belly + 0.046, w.back * 1.22 + 0.054], [y.crotch + 0.012 * s, w.hip + 0.036, w.belly + 0.036, w.back * 1.22 + 0.044],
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
  ], { around: 32, z: -0.012, wave: (a, k) => 0.0035 * sin(a * 5 + k * 7) + 0.002 * sin(a * 11 - k * 9), dy: (a, k) => drop(a, k) + 0.005 * sin(a * 3 + k * 5), strip: [0.25, 0.5], turns: 3, allow: upper(net) }));
  out.push(sole(net, 1), sole(net, -1));
  return { name: "ranger", pieces: out, skinFrom: 10, neckFrom: 11 };
}

/** A wrapped tunic with a skirt, a wide sash, bare forearms with wraps, slim trousers and soft boots. */
export function courier(net) {
  const { y, w, s } = net.measure, P = net.field.parts, T = P.torsoAt, out = [];
  out.push(trousers(net, 0.55, 9), boots(net, 8.01, 0.009));
  out.push(shell(net, "tunic", "top", (k, r) => (k === "body" && r > 3 && r < 12) || (k === "arm" && r < 4), (k, r, p) => {
    if (k === "arm") return 0.01 + 0.012 * smooth(0.5, 4, r) + bunch(p[1], y.armpit, 0.05, 0.003, p[0], p[2]);
    return 0.01 + 0.01 * smooth(y.chest, y.waist + 0.06, p[1]) + bunch(p[1], y.waist + 0.06, 0.05, 0.0045, p[0], p[2]) - 0.006 * smooth(y.shoulder, y.neck, p[1]);
  }, { drape: 24, least: 0.007 }));
  const fold = (a, k) => k * (0.011 * sin(a * 8 + 1.5 * sin(a)) + 0.005 * sin(a * 17 + 2));
  const r = (h, rx, f, b) => [h, rx, f, b];
  out.push(ovals(net, "skirt", "trim", [
    r(y.waist + 0.01, w.waist + 0.018, w.belly + 0.018, w.back * 0.85 + 0.018), r(y.waist - 0.035 * s, w.waist * 1.14 + 0.026, w.belly + 0.028, w.back * 0.96 + 0.026),
    r(y.hip + 0.03 * s, w.hip + 0.034, w.belly + 0.04, w.back * 1.14 + 0.04), r(y.crotch + 0.04 * s, w.hip + 0.048, w.belly + 0.05, w.back * 1.2 + 0.056),
    r(y.crotch - 0.05 * s, w.hip + 0.062, w.belly + 0.066, w.back * 1.2 + 0.066), r(y.crotch - 0.13 * s, w.hip + 0.074, w.belly + 0.08, w.back * 1.2 + 0.076), r(y.crotch - 0.13 * s, w.hip + 0.062, w.belly + 0.068, w.back * 1.2 + 0.064),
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
  out.push(sole(net, 1), sole(net, -1));
  return { name: "courier", pieces: out, skinFrom: 3, neckFrom: 11 };
}
