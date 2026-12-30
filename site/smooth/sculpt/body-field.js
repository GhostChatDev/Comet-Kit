// One distance formula for the whole person, dressed: a short jacket, trousers, boots, gloves.
import { loft, smin, add, sub, unit, cross } from "./body-loft.js";
import { headField, earField, landmarks } from "./body-head.js";
import { boxSquared } from "../shapes.js";

const { max, min, abs, sqrt, exp } = Math;

/** The parts of the left side; x is mirrored when the field is read. */
export function parts(m) {
  const { w, y, joints: j, H, man, s, hand, foot, body } = m;
  const coat = 0.008 * s, pants = 0.004 * s, out = {};
  // Torso: from the fork of the legs up to the neck. t runs 0 to 1 over its height.
  const y0 = y.crotch - 0.005, y1 = y.neck + H * 0.04, T = (v) => (v - y0) / (y1 - y0);
  const rows = [
    [y.crotch - 0.005, w.hip * 0.6, w.front * 0.5, w.back * 0.7],
    [y.crotch + 0.04 * s, w.hip * 0.93, w.front * 0.78, w.back * 1.04],
    [y.hip, w.hip + pants, w.belly * 0.93 + pants, w.back * 1.12 + pants],
    [y.waist - 0.05 * s, mixY(w.waist * 1.1, w.hip, 0.45) + pants, w.belly * 0.93 + pants, w.back * 0.86],
    [y.waist - 0.038 * s, w.waist * 1.13 + pants + 0.006, w.belly * 0.93 + 0.01, w.back * 0.86 + 0.008], // belt
    [y.waist - 0.012 * s, w.waist * 1.08 + 0.006, w.belly * 0.93 + 0.007, w.back * 0.83 + 0.006],
    [y.waist - 0.008 * s, w.waist, w.belly * 0.9, w.back * 0.78],
    [y.waist + 0.012 * s, w.waist + coat * 2.1, w.belly * 0.9 + coat * 2, w.back * 0.8 + coat * 2], // jacket hem
    [y.rib, w.chest * 0.96 + coat, w.front * 0.92 + coat, w.back + coat],
    [y.chest, w.chest + coat, w.front * (man ? 1.06 : 1.1) + coat, w.back * 1.05 + coat],
    [y.armpit, w.chest * 1.04 + coat, w.front + coat, w.back * 1.04 + coat],
    [mixY(y.armpit, y.shoulder, 0.6), w.shoulder * 0.91 + coat, w.front * 0.78 + coat, w.back * 0.88 + coat],
    [y.shoulder, w.shoulder * 0.74 + coat, w.front * 0.57, w.back * 0.66 + coat],
    [y.shoulder + H * 0.09, w.neck * 1.35, w.neck * 1.0, w.neck * 1.25],
    [y1, w.neck * 0.9, w.neck * 0.8, w.neck * 0.9],
  ].map((r) => [T(r[0]), r[1], r[2], r[3]]);
  out.torso = loft([[0, y0, -0.004], [0, y1, -0.012]], rows, { n: 2.25 });
  const nb = [0, y.neck - H * 0.14, -0.022 * s], nt = [0, y.chin + H * 0.22, -0.004];
  out.neck = loft([nb, nt], [[0, w.neck * 1.25, w.neck, w.neck * 1.15], [0.35, w.neck, w.neck * 0.92, w.neck], [1, w.neck * 0.96, w.neck * 0.96, w.neck * 0.96]]);
  const a = w.arm, c = coat * 1.1;
  out.arm = loft([j.shoulder, j.elbow, j.wrist], [
    [-0.12, a * 0.8 + c, a * 0.9 + c, a * 0.9 + c], [0.1, a * 1.22 + c, a * 1.16 + c, a * 1.16 + c],
    [0.4, a * (1.02 + 0.14 * body.muscle) + c, a * (1.08 + 0.18 * body.muscle) + c, a + c], [0.82, a * 0.84 + c, a * 0.86 + c, a * 0.86 + c],
    [1, a * 0.86 + c, a * 0.82 + c, a * 0.9 + c], [1.24, a * 1.04 + c, a * 0.98 + c, a * 0.96 + c],
    [1.55, a * 0.9 + c, a * 0.86 + c, a * 0.84 + c], [1.74, a * 0.82 + c * 1.6, a * 0.76 + c * 1.6, a * 0.76 + c * 1.6],
    [1.79, a * 0.66, a * 0.66, a * 0.66], [1.83, a * 0.76, a * 0.68, a * 0.68], [1.86, a * 0.62, a * 0.62, a * 0.62],
    [2, hand.wide * 0.66, hand.wide * 0.72, hand.wide * 0.72],
  ]);
  const l = w.leg, p = pants, boot = 0.011 * s;
  out.leg = loft([j.hip, j.knee, j.ankle], [
    [-0.12, l * 0.92 + p, l * 0.9 + p, l * 1.02 + p], [0.12, l * 0.98 + p, l * 0.96 + p, l * 1.04 + p],
    [0.5, l * 0.8 + p, l * 0.86 + p, l * 0.79 + p], [0.85, l * 0.6 + p, l * 0.64 + p, l * 0.58 + p],
    [1, l * 0.57 + p, l * 0.63 + p, l * 0.55 + p], [1.14, l * 0.57 + p, l * 0.55 + p, l * 0.63 + p],
    [1.36, l * 0.62 + p, l * 0.54 + p, l * 0.77 + p], [1.44, l * 0.6 + p, l * 0.53 + p, l * 0.72 + p],
    [1.475, l * 0.62 + boot * 1.7, l * 0.55 + boot * 1.7, l * 0.72 + boot * 1.5], // boot top
    [1.6, l * 0.52 + boot, l * 0.48 + boot, l * 0.58 + boot], [1.86, l * 0.36 + boot, l * 0.38 + boot, l * 0.37 + boot],
    [2.02, l * 0.38 + boot, l * 0.42 + boot, l * 0.43 + boot],
  ]);
  // Boot foot: from the ankle down and forward; side stays -x so the front turns to the top.
  const [ax, , az] = j.ankle, fw = foot.wide, fl = foot.long;
  const path = [[ax, y.ankle + 0.03 * s, az], [ax + 0.002, fw * 0.95, az + 0.012], [ax + 0.008, fw * 0.74, az + fl * 0.42], [ax + 0.013, fw * 0.62, az + fl * 0.68]];
  out.foot = loft(path, [
    [0, l * 0.37 + boot, l * 0.39 + boot, l * 0.39 + boot], [1, fw * 1.02, fw * 1.22, fw * 1.08],
    [2, fw * 1.08, fw * 0.8, fw * 0.9], [3, fw * 0.96, fw * 0.62, fw * 0.7],
  ], { side: [-1, 0, 0], n: 2.3 });
  out.hand = handParts(m);
  return out;
}
const mixY = (a, b, t) => a + (b - a) * t;

/** The palm, four fingers and a thumb. s runs to the thumb (front), n to the back of the hand. */
export function handParts(m) {
  const { joints: j, hand } = m;
  const d = unit(sub(j.wrist, j.elbow)), n = unit(cross(d, [0, 0, 1])), back = n[0] > 0 ? n : n.map((v) => -v);
  const thumbSide = unit(cross(back, d)), sd = thumbSide[2] > 0 ? thumbSide : thumbSide.map((v) => -v);
  const W = j.wrist, L = hand.long, hw = hand.wide, th = hand.thick;
  const at = (along, side, up) => add(add(add(W, d, along), sd, side), back, up);
  const palm = loft([W, at(L * 0.47, 0, 0)], [
    [0, th * 1.35, hw * 0.74, hw * 0.74], [0.45, th * 1.3, hw * 1.02, hw * 0.98], [1, th * 0.94, hw * 1.0, hw * 0.96],
  ], { forward: sd, side: back, n: 2.6 });
  const lens = [0.47, 0.55, 0.52, 0.42], radius = hw * 0.215;
  const fingers = lens.map((len, k) => {
    const offset = hw * (0.74 - 0.495 * k), splay = (1.5 - k) * 0.085;
    const dir = unit(add(add(d, sd, splay), back, -0.1));
    const root = at(L * (0.45 - 0.012 * abs(k - 1)), offset, 0);
    const k1 = add(root, dir, L * len * 0.46), tip = add(k1, unit(add(dir, back, -0.22)), L * len * 0.5);
    const r = radius * (k === 3 ? 0.9 : 1);
    return loft([root, k1, tip], [[-0.3, r * 1.04, r * 1.02, r * 1.02], [1, r * 0.98, r * 0.96, r * 0.96], [2, r * 0.78, r * 0.76, r * 0.76]], { forward: sd });
  });
  const tr = at(L * 0.16, hw * 0.72, -th * 0.35), tdir = unit(add(add(d, sd, 0.62), back, -0.28));
  const t1 = add(tr, tdir, L * 0.25), tt = add(t1, unit(add(d, sd, 0.22)), L * 0.21);
  const thumb = loft([tr, t1, tt], [[-0.2, radius * 1.45, radius * 1.4, radius * 1.4], [1, radius * 1.14, radius * 1.1, radius * 1.1], [2, radius * 0.86, radius * 0.84, radius * 0.84]], { forward: sd });
  return { d, back, sd, at, palm, fingers, thumb };
}

/** Distance to the dressed person, to the head alone, and where the head sits. */
export function makeBodyField(m, face = {}, { ears = true } = {}) {
  const P = parts(m), marks = landmarks(face, m.man, m.old);
  const H = m.H, centre = [0, m.y.head, 0.008];
  const skull = headField(marks), ear = earField(marks);
  const head = (x, y, z) => skull((x - centre[0]) / H, (y - centre[1]) / H, (z - centre[2]) / H) * H;
  const earAt = (x, y, z) => ear(x / H, (y - centre[1]) / H, (z - centre[2]) / H) * H;
  const HB = [-0.62 * H, centre[1] - 0.62 * H, centre[2] - 0.62 * H, 0.62 * H, centre[1] + 0.62 * H, centre[2] + 0.62 * H];
  const handList = [P.hand.palm, ...P.hand.fingers, P.hand.thumb];
  const handBox = handList.reduce((b, l) => b.map((v, i) => (i < 3 ? min(v, l.box[i]) : max(v, l.box[i]))), [...handList[0].box]);
  const near = (box, x, y, z, best) => { const far = boxSquared(box, x, y, z); return far === 0 || (best > -0.03 && far < (best + 0.03) ** 2); };
  const fold = (x, y, z, P0, amp, span) => {
    const u = (x - P0[0]) ** 2 + (y - P0[1]) ** 2 + (z - P0[2]) ** 2;
    return u > 0.02 ? 0 : amp * exp(-u / (span * span)) * Math.sin(y * 190 + x * 120 + 2.5 * Math.sin(z * 60 + x * 40));
  };
  const elbow = m.joints.elbow, knee = m.joints.knee, waist = [m.w.waist, m.y.waist + 0.05, 0], ankle = [m.joints.ankle[0], m.y.ankle + 0.1 * m.s, 0];
  const body = (X, y, z) => {
    const x = abs(X);
    let d = near(P.torso.box, x, y, z, 1e9) ? P.torso.distance(x, y, z) : sqrt(boxSquared(P.torso.box, x, y, z));
    if (near(P.leg.box, x, y, z, d)) d = smin(d, P.leg.distance(x, y, z), 0.016);
    if (near(P.foot.box, x, y, z, d)) d = smin(d, max(P.foot.distance(x, y, z), 0.002 - y), 0.018);
    if (near(P.arm.box, x, y, z, d)) d = smin(d, P.arm.distance(x, y, z), 0.022 * m.s);
    if (near(handBox, x, y, z, d)) {
      let h = P.hand.palm.distance(x, y, z);
      for (const f of P.hand.fingers) h = smin(h, f.distance(x, y, z), 0.002);
      h = smin(h, P.hand.thumb.distance(x, y, z), 0.014);
      d = smin(d, h, 0.008);
    }
    if (near(P.neck.box, x, y, z, d)) d = smin(d, P.neck.distance(x, y, z), 0.02 * m.s);
    // Cloth folds where it gathers, and the zip down the front.
    d += fold(x, y, z, elbow, 0.0022, 0.045) + fold(x, y, z, knee, 0.0016, 0.055) + fold(x, y, z, waist, 0.002, 0.05) + fold(x, y, z, ankle, 0.0022, 0.04);
    if (z > 0.04 && x < 0.012 && y > m.y.waist + 0.01 && y < m.y.shoulder) d += 0.0025 * exp(-((x / 0.0035) ** 2));
    return d;
  };
  const skin = (x, y, z) => {
    const d = body(x, y, z);
    return near(HB, x, y, z, d) ? smin(d, head(x, y, z), 0.022 * m.s) : d;
  };
  const whole = ears ? (x, y, z) => (near(HB, x, y, z, 0.03) ? smin(skin(x, y, z), earAt(x, y, z), 0.008) : skin(x, y, z)) : skin;
  const top = m.height + 0.05, side = abs(m.joints.wrist[0]) + m.hand.long;
  const box = [-side, -0.01, -0.3, side, top, 0.34];
  return { distance: whole, skin, head, parts: P, marks, centre, H, box };
}

export function slope(f, x, y, z, e = 0.0015) {
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  return unit([a - b - c + d, -a - b + c + d, -a + b - c + d]);
}
