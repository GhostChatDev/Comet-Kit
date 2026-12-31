// One distance formula for the whole person, dressed: a short jacket, trousers, boots, gloves.
import { loft, smin, add, sub, unit, cross } from "./body-loft.js";
import { headField, earField, landmarks } from "./body-head.js";
import { boxSquared } from "../shapes.js";
import { torsoRows, sleeveRows, legRows } from "./cut-form.js";
import { foldsOf } from "./folds.js";
import { placeOn, sleeveFold, legFold, torsoFold, sole } from "./wear-form.js";

const { max, min, abs, sqrt, exp } = Math;

/** The parts of the left side; x is mirrored when the field is read. */
export function parts(m) {
  const { w, y, joints: j, H, man, s, hand, foot, body } = m;
  const coat = 0.008 * s, pants = 0.004 * s, out = {};
  // Torso: from the fork of the legs up to the neck. t runs 0 to 1 over its height.
  const y0 = y.crotch - 0.005, y1 = y.neck + H * 0.04, T = (v) => (v - y0) / (y1 - y0);
  // The jacket hangs loose: a man's falls straight from the chest, a woman's comes in at the waist.
  const hang = man ? w.waist * 1.17 : w.waist * 1.2, bell = max(man ? w.waist * 1.2 : 0, w.hip * 1.01, j.hip[0] + w.leg * 0.98 + pants + 0.002), fb = w.belly * 1.12, bb = w.back * 1.06, band = 0.041 * s;
  const cut = m.cut?.torso, low = m.cut?.leg;
  const own = cut && torsoRows(cut, { bell, fb, bb, band, hang, pants, coat }, m);
  const rows = [
    [y.crotch - 0.005, w.hip * 0.6, w.front * 0.5, w.back * 0.7],
    [y.crotch + 0.04 * s, w.hip * 0.95, w.front * 0.8, w.back * 1.06],
    [mixY(y.crotch, y.hem, 0.72), w.hip * 1.0 + pants, w.belly * 0.99 + pants, w.back * 1.12 + pants],
    ...(own || [[y.hem - 0.004, w.hip * 0.99 + pants, w.belly * 0.99 + pants, w.back * 1.08 + pants],
    [y.hem + 0.001, bell + coat * 0.9, fb + coat * 0.9, bb * 1.06 + coat * 0.9], // the hem's lower edge
    [y.hem + band, bell * 0.99 + coat * 0.8, fb + coat * 0.8, bb * 1.05 + coat * 0.8],
    [y.hem + band * 1.12, bell * 0.985 + coat * 0.4, fb * 0.99 + coat * 0.4, bb * 1.04 + coat * 0.4],
    [y.hem + band * 1.75, bell * 1.0 + coat * 1.1, fb * 1.01 + coat * 1.1, bb * 1.05 + coat * 1.1], // blown out over it
    [y.waist, hang + coat, mixY(fb, w.front, 0.35) + coat, bb * 0.95 + coat],
    [y.rib, mixY(hang, w.chest, 0.6) + coat, w.front * 0.97 + coat, w.back * 1.02 + coat],
    [y.chest, w.chest * 1.03 + coat, w.front * (man ? 1.07 : 1.12) + coat, w.back * 1.08 + coat],
    [y.armpit, w.chest * 1.06 + coat, w.front + coat, w.back * 1.06 + coat],
    [mixY(y.armpit, y.shoulder, 0.6), w.shoulder * 0.93 + coat, w.front * 0.8 + coat, w.back * 0.9 + coat],
    [y.shoulder, w.shoulder * 0.76 + coat, w.front * 0.57, w.back * 0.68 + coat]]),
    [y.shoulder + H * 0.09, w.neck * 1.35, w.neck * 1.0, w.neck * 1.25],
    [y1, w.neck * 0.9, w.neck * 0.8, w.neck * 0.9],
  ].map((r) => [T(r[0]), r[1], r[2], r[3]]);
  out.torso = loft([[0, y0, -0.004], [0, y1, -0.012]], rows, { n: 2.25 });
  const nb = [0, y.neck - H * 0.14, -0.022 * s], nt = [0, y.chin + H * 0.22, -0.004];
  out.neck = loft([nb, nt], [[0, w.neck * 1.25, w.neck, w.neck * 1.15], [0.35, w.neck, w.neck * 0.92, w.neck], [1, w.neck * 0.96, w.neck * 0.96, w.neck * 0.96]]);
  const a = w.arm, c = coat * 1.1;
  // A loose sleeve with a cuff of its own; the wrist's skin shows for a moment before the hand.
  out.arm = loft([j.shoulder, j.elbow, j.wrist], cut ? sleeveRows(cut, a, coat, m) : [
    [-0.12, a * 0.8 + c, a * 0.9 + c, a * 0.9 + c], [0.1, a * 1.24 + c, a * 1.2 + c, a * 1.2 + c],
    [0.4, a * (1.1 + 0.14 * body.muscle) + c, a * (1.13 + 0.18 * body.muscle) + c, a * 1.08 + c], [0.82, a * 1.0 + c, a * 1.0 + c, a * 1.02 + c],
    [1, a * 1.0 + c, a * 0.97 + c, a * 1.04 + c], [1.24, a * 1.06 + c, a * 1.02 + c, a * 1.02 + c],
    [1.52, a * 0.98 + c, a * 0.95 + c, a * 0.94 + c], [1.69, a * 0.88 + c, a * 0.85 + c, a * 0.85 + c],
    [1.7, a * 0.89 + c * 1.35, a * 0.86 + c * 1.35, a * 0.86 + c * 1.35], [1.915, a * 0.87 + c * 1.3, a * 0.84 + c * 1.3, a * 0.84 + c * 1.3],
    [1.925, a * 0.62, a * 0.58, a * 0.58], [2, hand.wide * 0.66, hand.wide * 0.72, hand.wide * 0.72],
  ], { swell: 0.0003 });
  const l = w.leg, p = pants, boot = 0.011 * s;
  // Straight trousers down to the boot, then the boot's own shaft inside them.
  out.leg = loft([j.hip, j.knee, j.ankle], low ? legRows(low, l, p, boot) : [
    [-0.12, l * 0.94 + p, l * 0.9 + p, l * 1.02 + p], [0.12, l * 0.98 + p, l * 0.96 + p, l * 1.04 + p],
    [0.42, l * 0.86 + p, l * 0.88 + p, l * 0.9 + p], [0.8, l * 0.75 + p, l * 0.77 + p, l * 0.77 + p],
    [1, l * 0.72 + p, l * 0.75 + p, l * 0.73 + p], [1.3, l * 0.69 + p, l * 0.69 + p, l * 0.75 + p],
    [1.6, l * 0.66 + p, l * 0.66 + p, l * 0.71 + p], [1.8, l * 0.65 + p, l * 0.67 + p, l * 0.69 + p],
    [1.872, l * 0.66 + p, l * 0.69 + p, l * 0.7 + p], [1.882, l * 0.42 + boot, l * 0.44 + boot, l * 0.44 + boot],
    [2.02, l * 0.38 + boot, l * 0.42 + boot, l * 0.43 + boot],
  ], { swell: 0.0003 });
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

/** Folds count fully at the cloth and run out softly away from it: a hard end would show as smudges of shade. */
const near1 = (d) => { const k = max(0, 1 - (d / 0.06) ** 2); return k * k * (3 - 2 * k); };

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
  const { torso: cut, leg: low } = m.cut || {}, soft = cut ? cut.fold : 1, crease = low ? low.fold : 1, sleeve = cut ? cut.sleeve : 9, legEnd = low?.end ?? 9, real = foldsOf(cut?.folds), legs = foldsOf(low?.folds);
  const y0 = m.y.crotch - 0.005, y1 = m.y.neck + H * 0.04;
  // Folds end softly at the hem, and under the collar and the shoulder seam, where the cloth is held.
  const edge = (d, wide) => { const k = min(1, max(0, d / (wide * m.s))); return k * k * (3 - 2 * k); };
  const under = sole(P.foot, m), armLong = P.arm.segs[0].len, legLong = P.leg.segs[0].len;
  const body = (X, y, z) => {
    const x = abs(X);
    let d = near(P.torso.box, x, y, z, 1e9) ? P.torso.distance(x, y, z) : sqrt(boxSquared(P.torso.box, x, y, z));
    // Each piece brings its own folds; far from the surface they do not matter.
    if (abs(d) < (real ? 0.06 : 0.03)) d -= real ? near1(d) * real.torso((y - y0) / (y1 - y0), Math.atan2(X, z + 0.008)) * m.s * soft * edge(y - (cut.tail === "coat" || cut.tail === "dress" || cut.tail === "sundress" ? m.y.waist + 0.012 * m.s : m.y.hem), 0.03) * edge(m.y.shoulder - 0.035 * m.s - y, 0.07) : torsoFold(X, y, z, m) * soft;
    if (near(P.leg.box, x, y, z, d)) {
      let l = P.leg.distance(x, y, z);
      if (abs(l) < (legs ? 0.06 : 0.03)) { const at = placeOn(P.leg, x, y, z); if (at.t < legEnd) l -= legs ? near1(l) * legs.leg(at.t, at.th) * m.w.leg * crease : legFold(at, legLong, m.w.leg) * crease; }
      // Above the hem the legs lie under the jacket.
      d = y > m.y.hem ? d : smin(d, l, 0.016);
    }
    if (y < 0.25 * m.s && near(P.foot.box, x, y, z, d)) d = smin(smin(d, max(P.foot.distance(x, y, z), 0.002 - y), 0.006), under(x, y, z), 0.003);
    if (near(P.arm.box, x, y, z, d)) {
      let a = P.arm.distance(x, y, z);
      if (abs(a) < (real ? 0.06 : 0.03)) { const at = placeOn(P.arm, x, y, z); if (at.t < sleeve) a -= real?.arm ? near1(a) * real.arm(at.t, at.th) * m.w.arm * soft * edge(at.t - 0.1, 0.25 / m.s) : sleeveFold(at, armLong, m.w.arm) * soft; }
      d = smin(d, a, 0.022 * m.s);
    }
    if (near(handBox, x, y, z, d)) {
      let h = P.hand.palm.distance(x, y, z);
      for (const f of P.hand.fingers) h = smin(h, f.distance(x, y, z), 0.002);
      h = smin(h, P.hand.thumb.distance(x, y, z), 0.014);
      d = smin(d, h, 0.008);
    }
    if (near(P.neck.box, x, y, z, d)) d = smin(d, P.neck.distance(x, y, z), 0.02 * m.s);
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
