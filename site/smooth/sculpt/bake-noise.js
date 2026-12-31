// Fast value noise from a table: the same each time, and cheap enough for every texel.
const P = new Uint8Array(512), V = new Float32Array(256);
for (let i = 0, s = 7; i < 256; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; V[i] = ((s >>> 8) & 65535) / 65535; P[i] = i; }
for (let i = 255, s = 91; i > 0; i--) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; const j = (s >>> 8) % (i + 1), t = P[i]; P[i] = P[j]; P[j] = t; }
for (let i = 0; i < 256; i++) P[256 + i] = P[i];

/** A number 0..1 for a whole place. */
export const hash = (i, j, k) => V[P[P[P[i & 255] + (j & 255)] + (k & 255)]];

/** Smooth noise, 0..1. */
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let u = x - i, v = y - j, w = z - k;
  u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w);
  const a = P[i & 255] + (j & 255), b = P[(i + 1) & 255] + (j & 255), c = k & 255, d = (k + 1) & 255;
  const x00 = V[P[P[a] + c]] + u * (V[P[P[b] + c]] - V[P[P[a] + c]]), x10 = V[P[P[a + 1] + c]] + u * (V[P[P[b + 1] + c]] - V[P[P[a + 1] + c]]);
  const x01 = V[P[P[a] + d]] + u * (V[P[P[b] + d]] - V[P[P[a] + d]]), x11 = V[P[P[a + 1] + d]] + u * (V[P[P[b + 1] + d]] - V[P[P[a + 1] + d]]);
  const y0 = x00 + v * (x10 - x00);
  return y0 + w * (x01 + v * (x11 - x01) - y0);
}

/** How near the closest of random dots is, in cells, at most 1; one dot in each cell. */
export function dots(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let d = 1;
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (let c = k - 1; c <= k + 1; c++) {
    const n = P[P[P[a & 255] + (b & 255)] + (c & 255)], u = a + V[n] - x, v = b + V[(n + 85) & 255] - y, w = c + V[(n + 170) & 255] - z;
    d = Math.min(d, u * u + v * v + w * w);
  }
  return Math.sqrt(d);
}

/** 0 at a, 1 at b, soft between; a may be the larger. */
export const smooth = (a, b, x) => { let t = (x - a) / (b - a); t = t <= 0 ? 0 : t >= 1 ? 1 : t; return t * t * (3 - 2 * t); };
