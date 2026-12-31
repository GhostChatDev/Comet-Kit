// Strand pictures: x runs root to tip, y across the lock. Colour, alpha and a normal picture.
import { random } from "./hair-flow.js";

const { min, max, abs, sin, PI, floor, round, hypot } = Math;

/** Smooth noise that repeats after 1, with n steps. */
export function wave(n, seed) {
  const r = random(seed), list = Float32Array.from({ length: n }, () => r());
  return (x) => {
    const u = (x - floor(x)) * n, i = floor(u), k = u - i;
    return list[i % n] + (list[(i + 1) % n] - list[i % n]) * k * k * (3 - 2 * k);
  };
}

export const mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const ramp = (colours, t) => (t < 0.5 ? mixed(colours[0], colours[1], max(0, t) * 2) : mixed(colours[1], colours[2], min(1, t) * 2 - 1));

/** Normals from a height picture: `deep` is the height in pixels of a step of 1. */
export function normalsFrom(height, w, h, deep) {
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const at = (i, j) => height[((j + h) % h) * w + ((i + w) % w)];
    const nx = (-(at(x + 1, y) - at(x - 1, y)) / 2) * deep, ny = ((at(x, y + 1) - at(x, y - 1)) / 2) * deep, l = hypot(nx, ny, 1);
    rgba.set([round((nx / l) * 127 + 128), round((ny / l) * 127 + 128), round((1 / l) * 127 + 128), 255], (y * w + x) * 4);
  }
  return { w, h, rgba };
}

/**
 * The picture of hair. colours: [dark, mid, light] in sRGB. locks: 0 for a solid surface that
 * repeats, else that many ribbons one over another, each with ragged sides and tip.
 */
export function strands(colours, { size = 512, wide = size, times = 1, locks = 0, seed = 7, sheen = 0.22, band = 0.32, contrast = 0.34 } = {}) {
  const w = wide, h = size, rgba = new Uint8Array(w * h * 4), orm = new Uint8Array(w * h * 4), height = new Float32Array(w * h);
  const clump = wave((locks ? 13 : 7) * times, seed), lock = wave((locks ? 47 : 29) * times, seed + 1), fine = wave((locks ? 109 : 79) * times, seed + 2), bend = wave(5, seed + 3), along = wave(23, seed + 4), end = wave(61, seed + 5), lift = wave(17 * times, seed + 6);
  // Broad locks, a few across a whole surface, so the hair has light and dark masses.
  const mass = wave(locks ? 5 : 17, seed + 7);
  for (let j = 0; j < h; j += 1) {
    const v = (j + 0.5) / h, part = locks ? floor(v * locks) : 0;
    const s = locks ? (v * locks - part) * 2 - 1 : 0;
    for (let i = 0; i < w; i += 1) {
      const x = (i + 0.5) / w, y = v + 0.008 * sin(2 * PI * (x * 1.3 + bend(v) * 2)) + part * 0.13;
      const n = 0.34 * clump(y) + 0.32 * lock(y + x * 0.012) + 0.34 * fine(y - x * 0.01);
      const t = 0.5 + (n - 0.5) * 1.9 * contrast + (mass(y) - 0.5) * 0.24 + (along(x * 0.22 + lock(y)) - 0.5) * 0.14;
      let c = ramp(colours, t);
      // Dark at the root, a little lighter and warmer towards the tip.
      c = c.map((k) => k * (0.82 + 0.18 * min(1, x / 0.22)) * (1 + 0.1 * max(0, x - 0.55)));
      const gleam = max(0, 1 - abs(x - band - (lift(y) - 0.5) * 0.07) / 0.2) ** 2 * (0.75 + 0.6 * max(0, lock(y * 1.7) - 0.4));
      c = mixed(c, colours[2].map((k) => min(255, k * 1.25)), min(1, gleam * sheen));
      // The root is ragged too, so no hairline is a ruled line.
      let a = x < 0.035 * fine(y * 1.3) ? 0 : 1;
      if (locks) {
        const side = 0.62 + 0.5 * fine(y * 0.7 + 0.31) - 0.3 * max(0, x - 0.5);
        const tip = 0.74 + 0.3 * end(y) + 0.06 * fine(y * 2.3);
        if (abs(s) > side || x > tip) a = 0;
      }
      rgba.set([min(255, c[0]), min(255, c[1]), min(255, c[2]), a * 255], (j * w + i) * 4);
      height[j * w + i] = n;
      // Shade in the grooves, a shine that runs along the tops, no metal.
      orm.set([min(255, 190 + 130 * n), 255 * min(1, max(0.3, 0.72 - 0.5 * n)), 0, 255], (j * w + i) * 4);
    }
  }
  return { map: { w, h, rgba }, normalMap: normalsFrom(height, w, h, 3.2), roughMap: { w, h, rgba: orm } };
}
