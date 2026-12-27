// Seeded random generators. Pure math, identical in browser and Node.

/** Mulberry32 PRNG. Returns a function yielding floats in [0, 1). */
export function mulberry32(seed = 0) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random helper bundle used by synths. */
export function rng(seed = 0) {
  const next = mulberry32(seed);
  return {
    next,
    range: (min, max) => min + (max - min) * next(),
    int: (min, max) => Math.floor(min + (max - min + 1) * next()),
    sign: () => (next() < 0.5 ? -1 : 1),
    pick: (list) => list[Math.min(list.length - 1, Math.floor(next() * list.length))],
  };
}

/** Mix a base seed with a variation index so each variation has its own repeatable stream. */
export function mixSeed(seed, index = 0) {
  let h = ((seed >>> 0) ^ Math.imul((index + 1) >>> 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** White noise in [-1, 1) drawn only from the given generator. */
export function whiteNoise(r, n) {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) out[i] = r.next() * 2 - 1;
  return out;
}

/** Pink (1/f) noise in roughly [-1, 1], scaled to a sane peak. */
export function pinkNoise(r, n) {
  const out = new Float32Array(n);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  const fn = typeof r === "function" ? r : () => r.next();
  for (let i = 0; i < n; i += 1) {
    const w = fn() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.96900 * b2 + w * 0.1538520;
    b3 = 0.86650 * b3 + w * 0.3104856;
    b4 = 0.55000 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.0168980;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return out;
}
