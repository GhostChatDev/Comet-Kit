// Seeded recipes and math helpers for the separate Detailed 3D Bust maker.
// Pure deterministic functions (no DOM, no network, no AI).
export const RECIPE_VERSION = 1;

/** Three silhouettes sharing one recipe family: pick before texturing. */
export const SILHOUETTES = {
  beacon: {
    id: "beacon",
    name: "High-Collar Keeper",
    summary: "Tall flared collar, broad weathered cloak, bronze clasp, brass lantern crown.",
    head: { width: 0.96, depth: 1.04, jaw: 0.78, brow: 0.08, nose: 0.14, cheek: 0.06, height: 1.08 },
    neck: { radius: 0.31, height: 0.32, tilt: 0.04 },
    shoulders: { width: 1.62, depth: 0.88, drop: 0.28 },
    collar: { height: 0.48, radius: 0.50, flare: 0.24, thick: 0.065, openAngle: 0.48 },
    cloak: { folds: 9, depth: 0.065, sweep: 0.22 },
    headgear: { kind: "cap", brim: 0.18, crown: 0.38, tilt: -0.05 },
    clasp: { size: 0.15, offsetZ: 0.04 },
    palette: {
      skin: [0.76, 0.58, 0.47],
      skinShadow: [0.56, 0.39, 0.32],
      cloth: [0.16, 0.25, 0.27],
      clothTrim: [0.46, 0.36, 0.23],
      leather: [0.29, 0.19, 0.13],
      bronze: [0.64, 0.47, 0.27],
      bronzeDark: [0.22, 0.20, 0.16],
      hair: [0.20, 0.15, 0.12],
      eye: [0.17, 0.22, 0.24],
      lantern: [0.98, 0.82, 0.48],
    },
    seed: 101,
  },
  cowl: {
    id: "cowl",
    name: "Storm-Hood Keeper",
    summary: "Deep curved hood framing the face, heavy rope tie, ridged leather gorget.",
    head: { width: 0.92, depth: 1.02, jaw: 0.72, brow: 0.06, nose: 0.13, cheek: 0.05, height: 1.05 },
    neck: { radius: 0.30, height: 0.30, tilt: 0.03 },
    shoulders: { width: 1.54, depth: 0.92, drop: 0.32 },
    collar: { height: 0.34, radius: 0.48, flare: 0.12, thick: 0.075, openAngle: 0.56 },
    cloak: { folds: 11, depth: 0.078, sweep: 0.28 },
    headgear: { kind: "hood", brim: 0.28, crown: 0.52, tilt: 0.08 },
    clasp: { size: 0.13, offsetZ: 0.03 },
    palette: {
      skin: [0.74, 0.57, 0.46],
      skinShadow: [0.53, 0.38, 0.31],
      cloth: [0.23, 0.26, 0.29],
      clothTrim: [0.55, 0.41, 0.26],
      leather: [0.25, 0.17, 0.12],
      bronze: [0.59, 0.48, 0.32],
      bronzeDark: [0.20, 0.23, 0.20],
      hair: [0.16, 0.13, 0.11],
      eye: [0.20, 0.27, 0.26],
      lantern: [0.95, 0.78, 0.44],
    },
    seed: 202,
  },
  helm: {
    id: "helm",
    name: "Watchman Keeper",
    summary: "Riveted bronze storm-helm, layered shoulder pauldrons, crisp rolled scarf.",
    head: { width: 0.98, depth: 1.05, jaw: 0.84, brow: 0.10, nose: 0.15, cheek: 0.07, height: 1.06 },
    neck: { radius: 0.33, height: 0.29, tilt: 0.02 },
    shoulders: { width: 1.72, depth: 0.90, drop: 0.24 },
    collar: { height: 0.36, radius: 0.52, flare: 0.16, thick: 0.085, openAngle: 0.42 },
    cloak: { folds: 8, depth: 0.06, sweep: 0.18 },
    headgear: { kind: "helm", brim: 0.20, crown: 0.42, tilt: -0.02 },
    clasp: { size: 0.17, offsetZ: 0.05 },
    palette: {
      skin: [0.71, 0.54, 0.42],
      skinShadow: [0.50, 0.36, 0.28],
      cloth: [0.30, 0.22, 0.19],
      clothTrim: [0.62, 0.49, 0.31],
      leather: [0.26, 0.18, 0.12],
      bronze: [0.70, 0.52, 0.30],
      bronzeDark: [0.24, 0.21, 0.15],
      hair: [0.18, 0.14, 0.10],
      eye: [0.18, 0.20, 0.24],
      lantern: [0.99, 0.85, 0.52],
    },
    seed: 303,
  },
};

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Deterministic PRNG (Mulberry32). */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Periodic 2D value noise (tiles seamlessly over integer period). */
export function periodicNoise(u, v, period, seed) {
  const fx = u * period, fy = v * period;
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const tx = fx - x0, ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const hash = (ix, iy) => {
    const px = ((ix % period) + period) % period;
    const py = ((iy % period) + period) % period;
    let h = Math.imul(px + seed * 31, 374761393) + Math.imul(py + seed * 17, 668265263);
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const a = lerp(hash(x0, y0), hash(x0 + 1, y0), sx);
  const b = lerp(hash(x0, y0 + 1), hash(x0 + 1, y0 + 1), sx);
  return lerp(a, b, sy);
}

export function fbm(u, v, basePeriod, octaves, seed) {
  let sum = 0, amp = 0.5, norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += amp * periodicNoise(u, v, basePeriod * (1 << i), seed + i * 19);
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}

/** Catmull-Rom interpolation across control points [t, ...vals]. */
export function sampleCurve(points, t) {
  if (t <= points[0][0]) return points[0].slice(1);
  if (t >= points[points.length - 1][0]) return points[points.length - 1].slice(1);
  let i = 0;
  while (i < points.length - 2 && t > points[i + 1][0]) i += 1;
  const p0 = points[Math.max(0, i - 1)];
  const p1 = points[i];
  const p2 = points[i + 1];
  const p3 = points[Math.min(points.length - 1, i + 2)];
  const u = (t - p1[0]) / (p2[0] - p1[0] || 1e-6);
  const u2 = u * u, u3 = u2 * u;
  const out = [];
  for (let c = 1; c < p1.length; c += 1) {
    const v0 = p0[c], v1 = p1[c], v2 = p2[c], v3 = p3[c];
    out.push(0.5 * (2 * v1 + (-v0 + v2) * u + (2 * v0 - 5 * v1 + 4 * v2 - v3) * u2 + (-v0 + 3 * v1 - 3 * v2 + v3) * u3));
  }
  return out;
}

/** Fold ridge formula from the plan: amplitude * exp(-(d / width)^2) * fade. */
export function foldHeight(distance, width, amplitude, fade = 1) {
  const q = distance / (width || 1e-6);
  return amplitude * Math.exp(-q * q) * fade;
}
