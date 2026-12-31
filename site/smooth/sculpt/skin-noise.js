// Small value noise and spots for skin, the same every run.
const { floor, sqrt, sin, min } = Math;

export const hash = (i, j, k) => { const h = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return h - floor(h); };

/** Smooth noise from 0 to 1, one feature per unit. */
export function noise(x, y, z) {
  const i = floor(x), j = floor(y), k = floor(z), u = x - i, v = y - j, w = z - k;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), c = w * w * (3 - 2 * w);
  const mix = (p, q, t) => p + (q - p) * t;
  const row = (dj, dk) => mix(hash(i, j + dj, k + dk), hash(i + 1, j + dj, k + dk), a);
  return mix(mix(row(0, 0), row(1, 0), b), mix(row(0, 1), row(1, 1), b), c);
}

/** How near a random dot is, one dot at most per cell: { d: distance in cells, r: its own number }. */
export function spot(x, y, z) {
  const i = floor(x), j = floor(y), k = floor(z);
  let d = 9, r = 0;
  for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) for (let c = -1; c <= 1; c += 1) {
    const h = hash(i + a, j + b, k + c);
    const dx = i + a + h - x, dy = j + b + ((h * 17) % 1) - y, dz = k + c + ((h * 31) % 1) - z;
    const n = sqrt(dx * dx + dy * dy + dz * dz);
    if (n < d) { d = n; r = (h * 113) % 1; }
  }
  return { d: min(d, 1), r };
}
