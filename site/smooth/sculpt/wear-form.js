// What the clothes add to the body's plain lofts: folds where cloth bunches and the boot's sole.
// All lengths in metres; places on a limb are t (0 at its first joint, 1 at the next) and th (0 front).
import { noise } from "./bake-noise.js";

const { max, min, abs, sin, cos, exp, atan2, PI } = Math;
const bell = (v, at, wide) => exp(-(((v - at) / wide) ** 2));

/** Where a point lies on a limb: t along its joints and th round it, with the unit frame there. */
export function placeOn(loft, x, y, z) {
  let best = null;
  loft.segs.forEach((g, i) => {
    const p = [x - g.a[0], y - g.a[1], z - g.a[2]], along = p[0] * g.d[0] + p[1] * g.d[1] + p[2] * g.d[2];
    const h = min(i === loft.segs.length - 1 ? 9 : g.len, max(i ? 0 : -9, along));
    const far = (p[0] - g.d[0] * h) ** 2 + (p[1] - g.d[1] * h) ** 2 + (p[2] - g.d[2] * h) ** 2;
    if (best && best.far <= far) return;
    const a = p[0] * g.s[0] + p[1] * g.s[1] + p[2] * g.s[2], b = p[0] * g.f[0] + p[1] * g.f[1] + p[2] * g.f[2];
    best = { far, t: i + h / g.len, along: h, th: atan2(a, b), g, i };
  });
  return best;
}

/** A row of soft ridges: round on top, sharp in the valley, as pressed cloth is. */
const ridges = (v) => { const s = sin(v); return s > 0 ? s ** 0.8 : -((-s) ** 1.6) * 0.6; };

/** Folds of one sleeve. `a` is the arm's thickness. */
export function sleeveFold({ t, th }, len, a) {
  if (t < 0.05 || t > 1.75) return 0;
  const wob = noise(t * 7 + 3, cos(th) * 1.6 + 5, sin(th) * 1.6) - 0.5;
  // The inside of the elbow folds deepest; the folds run round it at a slant.
  const inner = 0.35 + 0.65 * max(0, cos(th - 0.5));
  const elbow = bell(t, 0.98, 0.26) * inner * ridges((t * len * 2 * PI) / (0.55 * a + 0.018) + 1.1 * sin(th) + 5 * wob);
  const cuff = bell(t, 1.56, 0.13) * (0.6 + 0.4 * sin(th * 2 + 1)) * ridges((t * len * 2 * PI) / (0.45 * a + 0.014) + 1.6 * sin(th + 1) + 6 * wob);
  const top = bell(t, 0.24, 0.16) * max(0, cos(th - 0.9)) * ridges(th * 3.4 + t * 6 + 4 * wob) * 0.5;
  return a * (0.062 * elbow + 0.04 * cuff + 0.045 * top);
}

/** Folds of one trouser leg. */
export function legFold({ t, th }, len, l) {
  if (t < -0.1 || t > 1.9) return 0;
  const wob = noise(t * 6 + 11, cos(th) * 1.5, sin(th) * 1.5 + 7) - 0.5, back = max(0, -cos(th)), front = max(0, cos(th));
  // Behind the knee and just over it; stacked low down where the cloth meets the boot.
  const knee = bell(t, 1.02, 0.17) * (0.08 + 0.95 * back) * ridges((t * len * 2 * PI) / 0.062 + 1.5 * sin(th) + 5 * wob);
  const low = bell(t, 1.66, 0.17) * (0.65 + 0.35 * sin(th + 0.6)) * ridges((t * len * 2 * PI) / 0.058 + 1.8 * sin(th + 0.4) + 7 * wob);
  // Pulled lines that fan out from the fork of the legs.
  const fork = bell(t, 0.12, 0.17) * (front + 0.5 * back) * ridges(th * 4.2 - t * 9 + 5 * wob);
  return l * (0.03 * knee + 0.055 * low + 0.022 * fork);
}

/** Folds of the jacket's body: blown out over the hem, pulled from the arm pits. */
export function torsoFold(x, y, z, m) {
  const { y: Y, s, w } = m, up = y - Y.hem;
  if (up < 0.035 * s || y > Y.shoulder) return 0;
  const th = atan2(x, z), wob = noise(x * 9 + 2, y * 9, z * 9 + 4) - 0.5;
  const gathers = bell(up, 0.075 * s, 0.045 * s) * ridges(th * 11 + 9 * wob) * 0.0016;
  const px = abs(x) - w.chest * 0.92, py = y - Y.armpit, angle = atan2(py, -px);
  const far = Math.hypot(px, py) / s;
  // Pulled lines leave the arm pit; none start in its very corner.
  const pull = exp(-((far - 0.075) ** 2) / 0.0022) * ridges(angle * 4.2 + 8 * wob) * 0.002;
  const side = bell(y, Y.waist, 0.08 * s) * max(0, abs(sin(th)) - 0.35) * ridges((y * 2 * PI) / 0.075 + 1.5 * th + 6 * wob) * 0.0035;
  return s * (gathers + pull + side);
}

/** The boot's thick sole: the foot's own outline a little wider, flat on the ground, with a heel. */
export function sole(footLoft, m) {
  const { s, joints, foot } = m, top = 0.03 * s, at = 0.05 * s;
  const az = joints.ankle[2];
  return (x, y, z) => {
    const out = footLoft.distance(x, at, z) - 0.0055 * s;
    // Between heel and ball the sole is cut away underneath.
    const arch = 0.011 * s * bell(z, az + foot.long * 0.27, foot.long * 0.1);
    return max(out, y - top, 0.001 + arch - y);
  };
}
