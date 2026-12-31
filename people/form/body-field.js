// One distance formula for the whole person. Clothes are laid on it later (people/wear-*.mjs).
import { loft, smin, add, sub, unit, cross } from "./body-loft.js";
import { headField, earField, landmarks } from "./body-head.js";
import { bodyParts, egg, rod } from "./body-parts.js";
import { boxSquared } from "./box.js";

const { max, min, abs, sqrt } = Math;

/** The parts of the left side; x is mirrored when the field is read. */
export const parts = (m) => ({ ...bodyParts(m), hand: handParts(m) });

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
  const body = (X, y, z) => {
    const x = abs(X);
    let d = near(P.torso.box, x, y, z, 1e9) ? P.torso.distance(x, y, z) : sqrt(boxSquared(P.torso.box, x, y, z));
    if (y > m.y.crotch - 0.06 && y < m.y.neck + 0.06) {
      d = z > 0 ? smin(d, egg(P.chest, x, y, z), 0.04 * m.s) : smin(d, egg(P.seat, x, y, z), 0.045 * m.s);
      d = smin(d, rod(P.slope, x, y, z), 0.05 * m.s);
    }
    if (near(P.leg.box, x, y, z, d)) d = smin(d, P.leg.distance(x, y, z), 0.04 * m.s);
    if (near(P.foot.box, x, y, z, d)) d = smin(d, max(P.foot.distance(x, y, z), 0.002 - y), 0.018);
    if (near(P.arm.box, x, y, z, d)) d = smin(d, P.arm.distance(x, y, z), 0.022 * m.s);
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
