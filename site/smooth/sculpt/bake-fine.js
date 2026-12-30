// The fine relief of each material: a height on the true surface, and what is there, for the
// paint. It lives only in the pictures, so it has no limit of fineness.
import { hash, noise, smooth } from "./bake-noise.js";
import { locate, scaleAt } from "./bake-scales.js";
import { toLine, MOUTH } from "./bake-forms.js";

const { abs, max, min, hypot, sqrt, atan2, cos, floor, PI } = Math;
export const SKIN = 0, STEEL = 1, BRASS = 2, LEATHER = 3, CLOTH = 4, HORN = 5, EYE = 6;

// A line cut where a tilted plane passes a place of its own in each cube.
function scratches(x, y, z, size) {
  const i = floor(x / size), j = floor(y / size), k = floor(z / size), n = hash(i, j, k);
  if (n < 0.45) return 0;
  const dx = x / size - i - 0.5, dy = y / size - j - 0.5, dz = z / size - k - 0.5;
  const a = hash(j, k, i) * 2 - 1, b = hash(k, i, j) * 2 - 1, c = hash(i + 7, j, k) * 2 - 1, l = hypot(a, b, c) || 1;
  const off = abs(dx * a + dy * b + dz * c) / l * size, r = sqrt(dx * dx + dy * dy + dz * dz);
  return smooth(0.0016, 0.0002, off) * smooth(0.46, 0.2, r) * (n - 0.45) * 1.8;
}

const dome = (d, r) => (d < r ? sqrt(1 - (d / r) ** 2) : 0);
const rivetAt = (list, x, y, z) => {
  let h = 0;
  for (let i = 0; i < list.length; i++) {
    const p = list[i], a = x - p[0], b = y - p[1], c = z - p[2], d = a * a + b * b + c * c;
    if (d < 0.00017) h = max(h, dome(sqrt(d), 0.012));
  }
  return h;
};

// Places and sizes of the knobs on the head, one side.
const KNOBS = [[0, 1.738, 0.315, 0.011], [0, 1.742, 0.287, 0.014], [0, 1.753, 0.255, 0.017], [0, 1.768, 0.222, 0.018],
  [0.052, 1.776, 0.125, 0.02], [0.064, 1.768, 0.158, 0.018], [0.074, 1.755, 0.187, 0.015], [0.078, 1.741, 0.212, 0.012],
  [0.098, 1.684, 0.118, 0.018], [0.102, 1.662, 0.092, 0.017], [0.096, 1.70, 0.09, 0.015], [0.038, 1.80, 0.10, 0.017], [0.025, 1.805, 0.07, 0.019]];
const rivetKnobs = (x, y, z) => {
  let h = 0;
  for (let i = 0; i < KNOBS.length; i++) {
    const k = KNOBS[i], a = x - k[0], b = y - k[1], c = z - k[2], d = a * a + b * b + c * c, r = k[3];
    if (d < r * r) h = max(h, (1 - d / (r * r)) ** 0.7);
  }
  return h;
};

/** Our own sign on the breast: a ring, six leaves and a bead. */
function sign(x, y) {
  const r = hypot(x, y);
  if (r > 0.075) return 0;
  const a = atan2(y, x), leaf = abs(cos(a * 3)) ** 3 * 0.03 + 0.016;
  return max(smooth(0.006, 0.002, abs(r - 0.062)), smooth(-0.002, 0.003, leaf - r) * smooth(0.014, 0.018, r), smooth(0.011, 0.008, r));
}

export const fine = {
  skin(at, x, y, z, loc) {
    const s = scaleAt(loc, x, y, z, at.scale);
    const deep = min(0.0085, s.size * 0.2);
    let h = s.h * deep + noise(x * 260, y * 260, z * 260) * 0.00045 + noise(x * 90, y * 90, z * 90) * 0.0008;
    at.mat = SKIN; at.h01 = s.h; at.id = s.id; at.belly = s.belly; at.line = 0;
    if (y > 1.56 && z > 0.07) {
      const m = toLine(MOUTH, abs(x), y, z);
      at.line = smooth(0.007, 0.002, m);
      // Smoother lips, and no scales in the cut of the mouth.
      h *= smooth(0.004, 0.016, m);
      h -= at.line * 0.002;
      // Larger bony knobs along the brow and the ridge of the snout.
      const knob = rivetKnobs(abs(x), y, z);
      h = h * (1 - min(1, knob * 2)) + knob * 0.009;
      if (knob > 0) at.h01 = 0.35 + 0.65 * knob;
    }
    return h;
  },
  steel(at, x, y, z, loc, piece) {
    const e = -piece.region(x, y, z);
    at.mat = e < 0.0165 ? BRASS : STEEL; at.e = e;
    let groove = max(smooth(0.0028, 0.0008, abs(e - 0.026)), smooth(0.0018, 0.0006, abs(e - 0.033)));
    // The breastplate: a raised middle and lines that sweep out from it.
    let ridge = 0;
    if (piece.sign && z > 0.08) {
      const ax = abs(x);
      ridge = max(0, 1 - ax / 0.014) * smooth(1.45, 1.40, y);
      groove = max(groove, smooth(0.0026, 0.0007, abs(y - 1.205 - ax * ax * 2.6)), smooth(0.0018, 0.0006, abs(y - 1.19 - ax * ax * 2.6)));
    }
    const rivet = rivetAt(piece.rivets, x, y, z);
    const mark = piece.sign && z > 0.08 ? sign(x + 0.085, y - 1.30) : 0;
    const cut = scratches(x, y, z, 0.075) * 0.7 + scratches(x + 5.1, y, z, 0.038) * 0.5;
    at.line = groove; at.rivet = rivet; at.cut = cut; at.sign = mark;
    if (mark > 0.5) at.mat = BRASS;
    if (rivet > 0) at.mat = BRASS;
    let h = ridge * 0.004 - groove * 0.0024 + rivet * 0.006 + mark * 0.0028 - cut * 0.0006;
    h += noise(x * 55, y * 55, z * 55) * 0.0009 + noise(x * 300, y * 300, z * 300) * 0.00012;
    // Chased marks on the trim, a bead every finger's width.
    if (at.mat === BRASS && !rivet && !mark) h += noise(x * 150, y * 150, z * 150) * 0.0004;
    return h;
  },
  leather(at, x, y, z, loc, piece) {
    const e = -piece.region(x, y, z), d = abs(e - 0.0085);
    const dash = smooth(-0.25, 0.25, cos((x * 0.9 + y + z * 0.7) * ((2 * PI) / 0.017)));
    const stitch = smooth(0.0024, 0.001, d) * dash;
    const g = noise(x * 190, y * 190, z * 190), crease = smooth(0.05, 0.0, abs(noise(x * 38, y * 90, z * 38) - 0.5));
    at.mat = LEATHER; at.e = e; at.line = smooth(0.0035, 0.001, d) * (1 - stitch); at.stitch = stitch; at.cut = crease;
    return (g - 0.5) * 0.0011 + stitch * 0.0018 - at.line * 0.0012 - crease * 0.0007 + noise(x * 45, y * 45, z * 45) * 0.0012;
  },
  cloth(at, x, y, z, loc, piece) {
    const e = piece.name === "tabard" ? min(0.105 - abs(x), y - (0.615 + 0.06 * (1 - abs(abs(x) - 0.055) / 0.055))) : -piece.region(x, y, z);
    const weave = cos(x * 560 + y * 30) * cos(y * 560 + z * 560);
    const hem = smooth(0.0165, 0.0145, abs(e - 0.02) + 0.006), stitch = smooth(0.0022, 0.001, abs(e - 0.033)) * smooth(-0.2, 0.2, cos((x + y + z) * ((2 * PI) / 0.014)));
    at.mat = CLOTH; at.e = e; at.hem = hem; at.stitch = stitch; at.weave = weave;
    at.sign = piece.name === "tabard" && z > 0 ? sign(x * 1.15, (y - 0.82) * 1.15) : 0;
    return weave * 0.00035 + hem * 0.0016 + stitch * 0.001 + at.sign * 0.0016 + noise(x * 70, y * 40, z * 70) * 0.001;
  },
  horn(at, x, y, z) {
    const ring = noise(x * 18, y * 70, z * 18), grain = noise(x * 190, y * 60, z * 190);
    at.mat = HORN; at.id = ring; at.line = smooth(0.09, 0.0, abs(ring - 0.5));
    return grain * 0.0009 - at.line * 0.001;
  },
  eye(at) {
    at.mat = EYE;
    return 0;
  },
};
export { locate };
