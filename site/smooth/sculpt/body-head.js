// The head as a formula, in head units: 1 from chin to crown, 0 near the eye line, z to the face.
import { loft, smin, smooth } from "./body-loft.js";

const { min, max, abs, sqrt, hypot, sin, cos, exp, PI } = Math;

// 0 is the plain face; each runs about -1 to 1.
export const FACE = {
  width: 0, depth: 0, jaw: 0, jawDrop: 0, chinWidth: 0, chin: 0, cheekbone: 0, cheek: 0, brow: 0, browHeight: 0,
  eyeSize: 0, eyeGap: 0, eyeTilt: 0, eyeOpen: 0, noseLength: 0, noseWidth: 0, bridge: 0, tip: 0,
  mouthWidth: 0, lips: 0, mouthHeight: 0, ears: 0, forehead: 0, smile: 0.3,
  // Fine places, counted in the steps below.
  eyeY: 0, eyeX: 0, eyeW: 0, eyeH: 0, mouthY: 0, mouthW: 0, noseY: 0, noseZ: 0, noseW: 0, browY: 0, browArch: 0,
  corner: 0, lipUp: 0, lipLow: 0, earX: 0, earY: 0, earS: 0, headW: 0, headH: 0,
};
/** One step of each fine number, in head units (earS: a share of the ear's size). */
export const STEP = { eyeY: 0.02, eyeX: 0.02, eyeW: 0.012, eyeH: 0.008, mouthY: 0.025, mouthW: 0.02, noseY: 0.025, noseZ: 0.02, noseW: 0.012, browY: 0.025, browArch: 0.015, corner: 0.012, lipUp: 0.008, lipLow: 0.008, earX: 0.025, earY: 0.03, earS: 0.1, headW: 0.04, headH: 0.04 };

/** Where the features sit; the field and the face loops both read this. */
export function landmarks(face = {}, man = 0, old = 0) {
  const f = { ...FACE, ...face };
  const n = (k) => f[k] * STEP[k];
  const eye = { x: 0.146 + 0.022 * f.eyeGap + n("eyeX"), y: -0.012 + n("eyeY"), z: 0.256, r: 0.087 + 0.006 * f.eyeSize };
  eye.w = (0.074 + 0.01 * f.eyeSize) * (1 - 0.05 * man) + n("eyeW");
  eye.h = max(0.012, (0.034 + 0.006 * f.eyeSize + 0.007 * f.eyeOpen) * (1 - 0.16 * man) + n("eyeH"));
  eye.tilt = 0.08 + 0.2 * f.eyeTilt - 0.08 * old;
  eye.lift = 0.006 * f.smile; // a smile pushes the lower lid up
  const nose = { y: -0.178 - 0.04 * f.noseLength + 0.012 * f.tip + n("noseY"), z: 0.486 + 0.022 * f.noseLength + 0.012 * f.tip + n("noseZ"), w: max(0.022, 0.036 + 0.017 * f.noseWidth + 0.006 * man + n("noseW")) };
  const mouth = {
    y: -0.305 - 0.025 * f.mouthHeight - 0.02 * f.noseLength + n("mouthY"), w: 0.1 + 0.024 * f.mouthWidth + 0.008 * man + n("mouthW"),
    lip: (0.031 + 0.015 * f.lips) * (1 - 0.28 * man) * (1 - 0.3 * old), smile: f.smile, corner: n("corner"), up: n("lipUp"), low: n("lipLow"),
  };
  // A person may bring brows drawn by hand: nine places of [x, y, half height] from the nose out.
  return { f, man, old, eye, nose, mouth, brow: face.browLine || null };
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
export const lipLine = (m, x) => m.mouth.y + (m.mouth.smile * 0.045 + m.mouth.corner) * smooth(0, 1, abs(x) / m.mouth.w) - 0.008 * m.old * (x / m.mouth.w) ** 2;
/** The open eye's upper and lower edge at u from -1 (nose) to 1 (ear). */
export const eyeEdge = (m, u) => {
  const e = m.eye, bell = max(0, 1 - u * u), base = e.y + u * e.tilt * e.w;
  return [base + e.h * 1.18 * bell ** 0.7 * (1 - 0.12 * u), base - e.h * 0.82 * bell ** 0.85 * (1 + 0.1 * u) + e.lift * bell];
};

export function headField(m) {
  const { f, man, old, eye, nose, mouth } = m;
  const wide = 1 + 0.11 * f.width + 0.02 * man + f.headW * STEP.headW, tall = 1 + f.headH * STEP.headH, deep = 1 + 0.06 * f.depth;
  const jawX = 0.185 + 0.055 * f.jaw + 0.07 * man, jawY = -0.26 - 0.03 * f.jawDrop - 0.035 * man;
  const chinY = -0.4 - 0.035 * f.chin - 0.025 * man, chinZ = 0.303 + 0.042 * f.chin + 0.015 * man, chinX = 0.04 + 0.032 * f.chinWidth + 0.034 * man;
  const cheekX = 0.196 + 0.045 * f.cheekbone, full = max(0.25, 0.8 + 0.9 * f.cheek - 0.3 * man - 0.3 * old);
  const smile = max(0, mouth.smile);
  return (X, Y, z) => {
    const x = abs(X), y = Y > 0 ? Y / tall : Y; // headH raises only the skull above the eyes
    // Skull, then the face mass under it, then the jaw's two bars.
    let d = ell(x, y, z, 0, 0.085 + 0.01 * f.forehead, -0.06 * deep, 0.352 * wide, 0.415, 0.415 * deep);
    d = smin(d, ell(x, y, z, 0, -0.09, 0.065, (0.295 + 0.012 * man) * wide, 0.32, 0.285), 0.14);
    d = smin(d, rod(x, y, z, [jawX - 0.03, jawY + 0.01, 0.0], [chinX, chinY + 0.02, chinZ - 0.05], 0.08 + 0.018 * man, 0.066 + 0.008 * man), 0.2);
    d = smin(d, rod(x, y, z, [jawX - 0.01, jawY, -0.01], [jawX + 0.01, 0.0, -0.05], 0.07, 0.07), 0.11);
    d = smin(d, ell(x, y, z, 0, chinY, chinZ - 0.035, chinX + 0.035, 0.07 + 0.008 * man, 0.07), 0.07);
    d = smin(d, ell(x, y, z, 0, -0.29, 0.15, jawX * 0.86, 0.15, 0.2), 0.1); // floor of the mouth
    d = smin(d, ell(x, y, z, cheekX, -0.085, 0.19, 0.1, 0.078, 0.118), 0.16);
    d = smin(d, ell(x, y, z, 0.15, -0.21, 0.19, 0.085 + 0.022 * full, 0.1, 0.095 + 0.028 * full), 0.17);
    // The apple of the cheek, carried up by a smile.
    d = smin(d, ell(x, y, z, 0.162, -0.125 + 0.012 * smile, 0.221, 0.084, 0.062, 0.084 + 0.008 * smile), 0.12);
    // Brow ridge, then the sockets pressed in under it.
    const by = 0.085 + 0.018 * f.browHeight, out = 0.022 * f.brow + 0.024 * man - 0.008;
    d = smin(d, rod(x, y, z, [0.025, by - 0.008, 0.306 + out], [0.2, by + 0.008, 0.284 + out * 0.6], 0.032 + 0.008 * man, 0.026), 0.13);
    d = -smin(-d, ell(x, y, z, eye.x, eye.y + 0.004, 0.43, 0.105, 0.072, 0.105 - 0.01 * f.cheek), 0.055);
    // The dip between the brows, where the nose starts.
    d = -smin(-d, ell(x, y, z, 0, eye.y + 0.014, 0.442, 0.065, 0.07, 0.088), 0.1);
    // The nose: a low bridge, a round tip and two wings with a crease over them.
    const bridge = 0.024 + 0.01 * f.bridge + 0.007 * man;
    let n = rod(x, y, z, [0, 0.025, 0.29 + 0.012 * f.bridge], [0, nose.y + 0.016, nose.z - 0.033], bridge, nose.w * 0.86);
    n = smin(n, ell(x, y, z, 0, nose.y - 0.004, nose.z - 0.038, nose.w * 1.08, 0.044, 0.049), 0.028);
    // The flesh under the bridge, or a long nose would hang clear of the face.
    n = smin(n, rod(x, y, z, [0, nose.y + 0.012, 0.32], [0, nose.y - 0.006, nose.z - 0.052], nose.w * 0.7, nose.w * 0.62), 0.028);
    d = smin(d, n, 0.05);
    // The wings come last and hardly melt, so a crease stays round them; then the nostrils.
    const wx = nose.w * 0.94, wy = nose.y - 0.02, wz = nose.z - 0.07;
    if (x < 0.14 && abs(y - wy) < 0.09 && z > 0.25) {
      const wing = ell(x, y, z, wx, wy, wz, nose.w * 0.52, 0.03, 0.042);
      d = smin(d + 0.0025 * max(0, 1 - abs(wing - 0.006) / 0.014) * smooth(wx - 0.01, wx + nose.w * 0.5, x) * smooth(wy - 0.03, wy, y), wing, 0.028);
      d = -smin(-d, ell(x, y, z, nose.w * 0.62, nose.y - 0.052, nose.z - 0.06, nose.w * 0.3 + 0.002, 0.012, 0.017), 0.008);
    }
    // Lips: a soft muzzle, two rolled forms and the closed line between them.
    d = smin(d, ell(x, y, z, 0, mouth.y, 0.233, mouth.w * 1.35, 0.085, 0.1), 0.07);
    const line = lipLine(m, x), u = min(1, x / mouth.w), taper = max(0.25, 1 - u * u);
    const front = 0.352 - 0.075 * u * u - 0.012 * smile * u * u, proud = 0.027 * (1 - 0.3 * man) * (1 - 0.6 * u * u);
    const bow = 0.006 * (1 - smooth(0.0, 0.3, u)) - 0.004 * (1 - smooth(0, 0.12, u));
    // The two soft ridges under the nose.
    d = smin(d, rod(x, y, z, [0.013, nose.y - 0.055, 0.34], [0.022, mouth.y + mouth.lip * 0.9, 0.34], 0.005, 0.006), 0.018);
    if (x < mouth.w * 1.3) {
      const lx = max(0, x - mouth.w) * 0.8, lip = mouth.lip;
      const up = line + lip * 0.5 * taper + bow, down = line - lip * 0.72 * taper;
      const top = hypot(y - up, (z - front - proud + 0.006) * 0.9, lx) - lip * 0.7 * taper;
      const low = hypot(y - down, (z - front - proud * 0.9 + 0.01) * 0.9, lx) - lip * 0.9 * taper;
      d = smin(d, min(top, low), 0.01);
      // Under the lower lip the face steps back before the chin.
      if (z > 0.2) d += 0.008 * exp(-(((y - line + lip * 2.3) / 0.018) ** 2)) * (1 - smooth(0.35, 0.95, x / mouth.w));
      // The lips meet: only a soft groove, the dark line itself is painted.
      if (z > 0.25) d += 0.0035 * max(0, 1 - abs(y - line) / 0.011) * (1 - smooth(0.85, 1.05, x / mouth.w));
    }
    // Where a smile pulls in: a small dimple just outside each corner.
    if (smile > 0.3) d += 0.004 * min(1, smile) * max(0, 1 - hypot(x - mouth.w - 0.014, y - lipLine(m, mouth.w), (z - 0.29) * 0.5) / 0.022);
    // The lids: a shell round the ball with the almond taken out of it.
    const ex = x - eye.x, ball = hypot(ex, y - eye.y, z - eye.z);
    if (ball < eye.r + 0.06) {
      const u2 = max(-1, min(1, ex / eye.w)), [hi, lo] = eyeEdge(m, u2);
      const open = max(y - hi, lo - y, abs(ex) - eye.w, eye.z - z);
      const lid = max(ball - eye.r - 0.013, -open, eye.z - 0.02 - z);
      d = smin(d, lid, 0.022);
      // Only the opening is cut: a hollow behind the skin would catch the net's corners.
      d = max(d, -max(open, ball - eye.r - 0.012));
      const fold = hypot(y - (hi + 0.021 - 0.005 * old), max(0, abs(ex) - eye.w * 0.92), max(0, eye.z + 0.045 - z)) - 0.004;
      d = -smin(-d, fold, 0.012);
    }
    if (old > 0) d += 0.004 * old * max(0, 1 - hypot(x - mouth.w * 1.5, (y - mouth.y - 0.03) * 0.5, (z - 0.3) * 0.5) / 0.05);
    return d;
  };
}

/** The ear: an oval dish with a rim, for the sculpt; the net makes its own. */
export function earField(m) {
  const size = 1 + 0.12 * m.f.ears + 0.05 * m.man + m.f.earS * STEP.earS, wide = 1 + 0.07 * m.f.width + 0.02 * m.man;
  const cx = 0.352 * wide + m.f.earX * STEP.earX, cy = -0.055 + m.f.earY * STEP.earY, cz = -0.075;
  return (X, y, z) => {
    const x = abs(X);
    const zz = (z - cz) - (y - cy) * -0.18, xx = x - cx + zz * 0.28;
    let d = ell(xx, y, zz + cz, 0.012, cy, cz, 0.035, 0.125 * size, 0.07 * size);
    d = -smin(-d, ell(xx, y, zz + cz, 0.05, cy + 0.012, cz + 0.004, 0.03, 0.08 * size, 0.038 * size), 0.018);
    return smin(d, ell(xx, y, zz + cz, 0.028, cy - 0.025, cz + 0.038, 0.012, 0.022, 0.014), 0.012);
  };
}

const EAR = [[0.048, 0.092, 0.016], [0.064, 0.122, 0.048], [0.046, 0.094, 0.062], [0.028, 0.055, 0.026]];

/** A point of an ear loop: level 0 to 3 from the root over the rim into the bowl, s in degrees. */
export function earPoint(marks, level, s) {
  const { f, man } = marks, size = 1 + 0.12 * f.ears + 0.05 * man + f.earS * STEP.earS, wide = 1 + 0.07 * f.width + 0.02 * man;
  const i = min(2, max(0, Math.floor(level))), t = level - i;
  const [deep, tall, out] = [0, 1, 2].map((k) => EAR[i][k] + (EAR[i + 1][k] - EAR[i][k]) * t);
  const a = (s * PI) / 180, back = cos(a), up = sin(a);
  const y = -0.055 + f.earY * STEP.earY + up * tall * size, z = -0.075 - back * deep * size * (1 - 0.2 * smooth(0, 0.8, -up)) + up * 0.018;
  return [0.343 * wide + f.earX * STEP.earX * (0.25 + 0.25 * min(2, max(0, level))) + out * 0.85 + back * deep * 0.4 - 0.012 * smooth(0, 1, -up), y, z];
}

/** The brow's middle line: bu from 0 (by the nose) to 1 (the tail). Gives [x, y], and the half height of a drawn one. */
export function browAt(m, bu) {
  if (m.brow) {
    const n = m.brow.length - 1, t = max(0, min(1, bu)) * n, i = min(n - 1, Math.floor(t)), s = t - i;
    const P = (k) => m.brow[max(0, min(n, k))];
    // A smooth curve through every drawn place.
    return [0, 1, 2].map((k) => {
      const [a, b, c, d] = [P(i - 1)[k], P(i)[k], P(i + 1)[k], P(i + 2)[k]];
      return b + 0.5 * s * (c - a + s * (2 * a - 5 * b + 4 * c - d + s * (3 * (b - c) + d - a)));
    });
  }
  const arch = 0.028 + m.f.browArch * STEP.browArch;
  // Friendly brows: the nose end rides high enough that nobody looks cross.
  // One soft arc: no kink, a level start and a tail that sinks.
  const y = m.eye.y + 0.1 + 0.012 * m.f.browHeight + m.f.browY * STEP.browY + arch * exp(-(((bu - 0.6) / 0.36) ** 2)) - 0.068 * max(0, bu - 0.42) ** 2 - 0.01 * m.man + 0.008 * max(0, 1 - bu) ** 3;
  return [0.045 + bu * 0.207, y];
}

/** The named points of a face on its own form, in head units: what a picture can be checked against. */
export function points3d(m, head = headField(m)) {
  const { eye: e, nose: no, mouth: mo } = m, out = {};
  const front = (x, y) => {
    let z = 0.75;
    while (z > -0.2 && head(x, y, z) > 0) z -= 0.008;
    let a = z, b = z + 0.008;
    for (let i = 0; i < 6; i += 1) { const q = (a + b) / 2; if (head(x, y, q) > 0) b = q; else a = q; }
    return [x, y, a];
  };
  const lid = (x, y) => [x, y, e.z + sqrt(max(0, (e.r + 0.013) ** 2 - (abs(x) - e.x) ** 2 - (y - e.y) ** 2))];
  for (const [s, side] of [["L", -1], ["R", 1]]) {
    const at = (u) => side * (e.x + u * e.w), [hi, lo] = eyeEdge(m, 0);
    out[`eye${s}_out`] = lid(at(1), eyeEdge(m, 1)[1]); out[`eye${s}_in`] = lid(at(-1), eyeEdge(m, -1)[0]);
    out[`eye${s}_top`] = lid(at(0), hi); out[`eye${s}_bot`] = lid(at(0), lo);
    out[`iris${s}`] = [side * (e.x - 0.01 * e.r), e.y - 0.01 * e.r, e.z + e.r];
    for (const [name, bu] of [["in", 0], ["peak", 0.62], ["out", 1]]) { const [x, y] = browAt(m, bu); out[`brow${s}_${name}`] = front(side * x, y); }
    out[`wing${s}`] = front(side * no.w * 1.42, no.y - 0.018);
    out[`mouth${s}`] = front(side * mo.w, lipLine(m, mo.w));
    out[`cupid${s}`] = front(side * mo.w * 0.25, lipLine(m, mo.w * 0.25) + mo.lip * 0.93 + mo.up);
  }
  const l0 = lipLine(m, 0);
  out.bridge = front(0, e.y); out.nose_tip = front(0, no.y); out.nose_base = front(0, no.y - 0.052);
  out.lip_line = front(0, l0); out.lip_top = front(0, l0 + mo.lip * 0.92 + mo.up); out.lip_bot = front(0, l0 - mo.lip * 1.32 - mo.low);
  const solid = (y) => { for (let z = 0.16; z < 0.42; z += 0.012) if (head(0, y, z) < 0) return z; return null; };
  let y = -0.62;
  while (y < -0.2 && solid(y) === null) y += 0.004;
  out.chin = [0, y, solid(y) ?? 0.27];
  return out;
}
