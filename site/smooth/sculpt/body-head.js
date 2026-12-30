// The head as a formula, in head units: 1 from chin to crown, 0 near the eye line, z to the face.
import { loft, smin, smooth } from "./body-loft.js";

const { min, max, abs, sqrt, hypot } = Math;

// 0 is the plain face; each runs about -1 to 1.
export const FACE = {
  width: 0, depth: 0, jaw: 0, jawDrop: 0, chinWidth: 0, chin: 0, cheekbone: 0, cheek: 0, brow: 0, browHeight: 0,
  eyeSize: 0, eyeGap: 0, eyeTilt: 0, eyeOpen: 0, noseLength: 0, noseWidth: 0, bridge: 0, tip: 0,
  mouthWidth: 0, lips: 0, mouthHeight: 0, ears: 0, forehead: 0, smile: 0.3,
};

/** Where the features sit; the field and the face loops both read this. */
export function landmarks(face = {}, man = 0, old = 0) {
  const f = { ...FACE, ...face };
  const eye = { x: 0.146 + 0.022 * f.eyeGap, y: -0.012, z: 0.256, r: 0.087 + 0.006 * f.eyeSize };
  eye.w = (0.074 + 0.01 * f.eyeSize) * (1 - 0.05 * man);
  eye.h = (0.028 + 0.006 * f.eyeSize + 0.007 * f.eyeOpen) * (1 - 0.16 * man);
  eye.tilt = 0.08 + 0.2 * f.eyeTilt - 0.08 * old;
  const nose = { y: -0.178 - 0.04 * f.noseLength + 0.012 * f.tip, z: 0.452 + 0.022 * f.noseLength + 0.012 * f.tip, w: 0.036 + 0.017 * f.noseWidth + 0.006 * man };
  const mouth = { y: -0.305 - 0.025 * f.mouthHeight - 0.02 * f.noseLength, w: 0.1 + 0.024 * f.mouthWidth + 0.008 * man, lip: (0.031 + 0.015 * f.lips) * (1 - 0.28 * man) * (1 - 0.3 * old), smile: f.smile };
  return { f, man, old, eye, nose, mouth };
}

const ell = (x, y, z, cx, cy, cz, a, b, c) => {
  const u = (x - cx) / a, v = (y - cy) / b, w = (z - cz) / c, k = sqrt(u * u + v * v + w * w);
  return k < 1e-6 ? -min(a, b, c) : (k * (k - 1)) / hypot(u / a, v / b, w / c);
};
const rod = (x, y, z, a, b, r1, r2) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = min(1, max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return hypot(px - bx * t, py - by * t, pz - bz * t) - (r1 + (r2 - r1) * t);
};

/** The line where the lips meet: its height at x. */
export const lipLine = (m, x) => m.mouth.y + m.mouth.smile * 0.016 * smooth(0, 1, abs(x) / m.mouth.w) * 1.6 - 0.008 * m.old * (x / m.mouth.w) ** 2;
/** The open eye's upper and lower edge at u from -1 (nose) to 1 (ear). */
export const eyeEdge = (m, u) => {
  const e = m.eye, bell = max(0, 1 - u * u), base = e.y + u * e.tilt * e.w;
  return [base + e.h * 1.18 * bell ** 0.7 * (1 - 0.12 * u), base - e.h * 0.82 * bell ** 0.85 * (1 + 0.1 * u)];
};

export function headField(m) {
  const { f, man, old, eye, nose, mouth } = m;
  const wide = 1 + 0.11 * f.width + 0.02 * man, deep = 1 + 0.06 * f.depth;
  const jawX = 0.185 + 0.055 * f.jaw + 0.07 * man, jawY = -0.26 - 0.03 * f.jawDrop - 0.035 * man;
  const chinY = -0.4 - 0.035 * f.chin - 0.025 * man, chinZ = 0.29 + 0.042 * f.chin + 0.015 * man, chinX = 0.04 + 0.032 * f.chinWidth + 0.034 * man;
  const cheekX = 0.196 + 0.045 * f.cheekbone, full = 0.8 + 0.9 * f.cheek - 0.45 * man - 0.3 * old;
  return (X, y, z) => {
    const x = abs(X);
    // Skull, then the face mass under it, then the jaw's two bars.
    let d = ell(x, y, z, 0, 0.085 + 0.01 * f.forehead, -0.06 * deep, 0.352 * wide, 0.415, 0.415 * deep);
    d = smin(d, ell(x, y, z, 0, -0.09, 0.065, (0.295 + 0.012 * man) * wide, 0.32, 0.285), 0.14);
    d = smin(d, rod(x, y, z, [jawX - 0.03, jawY + 0.01, 0.0], [chinX, chinY + 0.02, chinZ - 0.05], 0.08 + 0.008 * man, 0.066), 0.2);
    d = smin(d, rod(x, y, z, [jawX - 0.01, jawY, -0.01], [jawX + 0.01, 0.0, -0.05], 0.07, 0.07), 0.11);
    d = smin(d, ell(x, y, z, 0, chinY, chinZ - 0.035, chinX + 0.035, 0.07 + 0.008 * man, 0.07), 0.07);
    d = smin(d, ell(x, y, z, 0, -0.29, 0.15, jawX * 0.86, 0.15, 0.2), 0.1); // floor of the mouth
    d = smin(d, ell(x, y, z, cheekX, -0.085, 0.19, 0.1, 0.078, 0.118), 0.12);
    d = smin(d, ell(x, y, z, 0.15, -0.21, 0.2, 0.085 + 0.025 * full, 0.1, 0.1 + 0.035 * full), 0.11);
    // Brow ridge, then the sockets pressed in under it.
    const by = 0.085 + 0.018 * f.browHeight, out = 0.022 * f.brow + 0.024 * man - 0.008;
    d = smin(d, rod(x, y, z, [0.025, by - 0.008, 0.325 + out], [0.2, by + 0.008, 0.29 + out * 0.6], 0.034 + 0.01 * man, 0.026), 0.09);
    d = -smin(-d, ell(x, y, z, eye.x, eye.y + 0.004, 0.43, 0.105, 0.072, 0.105 - 0.01 * f.cheek), 0.055);
    // The nose: bridge, tip and wings.
    const bridge = 0.025 + 0.01 * f.bridge + 0.007 * man;
    let n = rod(x, y, z, [0, 0.03, 0.316 + 0.012 * f.bridge], [0, nose.y + 0.02, nose.z - 0.034], bridge, nose.w * 0.68);
    n = smin(n, ell(x, y, z, 0, nose.y, nose.z - 0.03, nose.w * 0.92, 0.036, 0.038), 0.035);
    n = smin(n, ell(x, y, z, nose.w * 0.92, nose.y - 0.012, nose.z - 0.07, nose.w * 0.6, 0.027, 0.038), 0.022);
    d = smin(d, n, 0.065);
    d = -smin(-d, ell(x, y, z, nose.w * 0.6, nose.y - 0.034, nose.z - 0.055, 0.01, 0.006, 0.018), 0.01);
    // Lips: a soft muzzle, two full forms and the line between them.
    d = smin(d, ell(x, y, z, 0, mouth.y, 0.268, mouth.w * 1.35, 0.085, 0.1), 0.07);
    const line = lipLine(m, x), u = min(1, x / mouth.w), taper = max(0.25, 1 - u * u);
    const front = 0.372 - 0.075 * u * u;
    const bow = 0.006 * (1 - smooth(0.0, 0.3, u)) - 0.004 * (1 - smooth(0, 0.12, u));
    if (x < mouth.w * 1.3) {
      const lx = max(0, x - mouth.w) * 0.8;
      const up = line + mouth.lip * 0.5 * taper + bow, down = line - mouth.lip * 0.72 * taper;
      const top = hypot(y - up, (z - front + 0.006) * 0.9, lx) - mouth.lip * 0.66 * taper;
      const low = hypot(y - down, (z - front + 0.012) * 0.9, lx) - mouth.lip * 0.83 * taper;
      d = smin(d, min(top, low), 0.022);
      const slit = hypot((y - line) * 2.6, max(0, front - 0.008 - z), max(0, x - mouth.w * 0.96)) - 0.007;
      d = -smin(-d, slit, 0.012);
    }
    // The lids: a shell round the ball with the almond taken out of it.
    const ex = x - eye.x, ball = hypot(ex, y - eye.y, z - eye.z);
    if (ball < eye.r + 0.06) {
      const u2 = max(-1, min(1, ex / eye.w)), [hi, lo] = eyeEdge(m, u2);
      const open = max(y - hi, lo - y, abs(ex) - eye.w, eye.z - z);
      const lid = max(ball - eye.r - 0.013, -open, eye.z - 0.02 - z);
      d = smin(d, lid, 0.022);
      // Only the opening is cut: a hollow behind the skin would catch the net's corners.
      d = max(d, -max(open, ball - eye.r - 0.012));
      const fold = hypot(y - (hi + 0.022 - 0.006 * old), max(0, abs(ex) - eye.w), max(0, eye.z + 0.045 - z)) - 0.004;
      d = -smin(-d, fold, 0.012);
    }
    if (old > 0) d += 0.004 * old * max(0, 1 - hypot(x - mouth.w * 1.5, (y - mouth.y - 0.03) * 0.5, (z - 0.3) * 0.5) / 0.05);
    return d;
  };
}

/** The ear: an oval dish with a rim, for the sculpt; the net makes its own. */
export function earField(m) {
  const size = 1 + 0.12 * m.f.ears + 0.05 * m.man, wide = 1 + 0.07 * m.f.width + 0.02 * m.man;
  const cx = 0.352 * wide, cy = -0.055, cz = -0.075;
  return (X, y, z) => {
    const x = abs(X);
    const zz = (z - cz) - (y - cy) * -0.18, xx = x - cx + zz * 0.28;
    let d = ell(xx, y, zz + cz, 0.012, cy, cz, 0.035, 0.125 * size, 0.07 * size);
    d = -smin(-d, ell(xx, y, zz + cz, 0.05, cy + 0.012, cz + 0.004, 0.03, 0.08 * size, 0.038 * size), 0.018);
    return smin(d, ell(xx, y, zz + cz, 0.028, cy - 0.025, cz + 0.038, 0.012, 0.022, 0.014), 0.012);
  };
}
