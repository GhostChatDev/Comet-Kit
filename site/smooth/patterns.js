// Fine detail for the pictures: scales, grained leather and cloth folds. Nothing else: fur, knit,
// brushed metal and dents made the characters look dirty.
// pattern(name, mesh, options).sample(p, n, out) writes [height, slope x, y, z, tone to multiply].
import { layStamps, stampGrid, presence } from "./stamps.js";
import { noise, random } from "./noise.js";

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// size: from one to the next. depth: how high.
export const PATTERNS = { scales: { size: 0.1, depth: 0.0055 }, leather: { size: 0.036, depth: 0.0008 }, folds: { size: 0.22, depth: 0.018 } };
export const LEAST_SIZE = 0.02; // Under this a pattern is thinner than six texels.

/** A rounded plate that rises to its lower edge. Writes [height, cover, tone]; false outside. */
export function scale(x, y, rank, out) {
  const u = x / 0.66, v = y / (y > 0 ? 0.7 : 0.85), r = u * u + v * v;
  if (r >= 1) return false;
  out[0] = 0.18 + 0.82 * smooth(-0.75, 0.35, y) * (1 - 0.3 * r * r);
  out[1] = smooth(1, 0.4, r);
  out[2] = 0.95 + 0.09 * smooth(-0.4, 0.55, y) + 0.05 * (rank - 0.5) - 0.06 * smooth(0.55, 1, r) * smooth(-0.1, 0.3, y);
  return true;
}

function scales(mesh, o) {
  const reach = 0.9, find = stampGrid(layStamps(mesh, { ...o, spacing: o.size }), reach);
  const at = [0, 0, 0], right = [0, 0, 0], up = [0, 0, 0], e = 0.004;
  return (p, n, out) => {
    let h = 0, gx = 0, gy = 0, gz = 0, tone = 1;
    for (const s of find(p[0], p[1], p[2])) {
      const dx = p[0] - s.p[0], dy = p[1] - s.p[1], dz = p[2] - s.p[2], size = s.size;
      const x = (dx * s.s[0] + dy * s.s[1] + dz * s.s[2]) / size, y = (dx * s.f[0] + dy * s.f[1] + dz * s.f[2]) / size;
      if (x > reach || x < -reach || y > reach || y < -reach) continue;
      const off = dx * s.n[0] + dy * s.n[1] + dz * s.n[2];
      // Not through a thin part to its other side.
      if (off > size * 0.8 || off < -size * 0.8 || n[0] * s.n[0] + n[1] * s.n[1] + n[2] * s.n[2] < 0.3) continue;
      if (!scale(x, y, s.rank, at)) continue;
      const height = at[0] * o.depth, cover = at[1];
      const hasRight = scale(x + e, y, s.rank, right), hasUp = scale(x, y + e, s.rank, up);
      const hx = hasRight ? (right[0] * o.depth - height) / (e * size) : 0, hy = hasUp ? (up[0] * o.depth - height) / (e * size) : 0;
      const cx = ((hasRight ? right[1] : 0) - cover) / (e * size), cy = ((hasUp ? up[1] : 0) - cover) / (e * size);
      const over = height - h;
      gx += (hx * s.s[0] + hy * s.f[0] - gx) * cover + over * (cx * s.s[0] + cy * s.f[0]);
      gy += (hx * s.s[1] + hy * s.f[1] - gy) * cover + over * (cx * s.s[1] + cy * s.f[1]);
      gz += (hx * s.s[2] + hy * s.f[2] - gz) * cover + over * (cx * s.s[2] + cy * s.f[2]);
      h += over * cover;
      tone += (at[2] - tone) * cover;
    }
    out[0] = h; out[1] = gx; out[2] = gy; out[3] = gz; out[4] = tone;
    return out;
  };
}

/** From a height(x, y, z), the slope by one more step each way. */
function sloped(height, step, toneOf) {
  return (p, n, out) => {
    const [x, y, z] = p, h = height(x, y, z);
    out[4] = toneOf(h, x, y, z);
    out[0] = h;
    out[1] = (height(x + step, y, z) - height(x - step, y, z)) / (2 * step);
    out[2] = (height(x, y + step, z) - height(x, y - step, z)) / (2 * step);
    out[3] = (height(x, y, z + step) - height(x, y, z - step)) / (2 * step);
    return out;
  };
}

// Folds that fall from `pins` (where the cloth is held): flat at the pin, deeper the farther they hang.
function folds(mesh, { size, depth, seed, pins = [[0, 1, 0]], fall = 0.35 }) {
  const height = (x, y, z) => {
    let sum = 0, all = 0;
    for (let i = 0; i < pins.length; i++) {
      const dx = x - pins[i][0], dy = y - pins[i][1], dz = z - pins[i][2];
      const r = Math.hypot(dx, dy, dz), angle = Math.atan2(dx, Math.max(0.05, -dy));
      const w = 1 / (r * r + 0.01) ** 4;
      sum += w * Math.sin((angle * 1.1) / size + noise(angle * 2.2, r * 2.4, i, seed) * 2.2 + i * 2.1) * smooth(0.02, fall, r);
      all += w;
    }
    return (depth * sum) / all;
  };
  return sloped(height, 2e-3, (h) => 1 + 0.06 * (h / depth));
}

// Grained leather: cells with soft creases between them.
function leather(mesh, { size, depth, seed }) {
  const height = (px, py, pz) => {
    const x = px / size, y = py / size, z = pz / size, i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    let near = 9, next = 9;
    const a0 = x - i < 0.5 ? i - 1 : i, b0 = y - j < 0.5 ? j - 1 : j, c0 = z - k < 0.5 ? k - 1 : k;
    for (let a = a0; a <= a0 + 1; a++) for (let b = b0; b <= b0 + 1; b++) for (let c = c0; c <= c0 + 1; c++) {
      const u = a + 0.2 + 0.6 * random(a, b, c, seed) - x, v = b + 0.2 + 0.6 * random(a, b, c, seed + 1) - y, w = c + 0.2 + 0.6 * random(a, b, c, seed + 2) - z;
      const d = u * u + v * v + w * w;
      if (d < near) { next = near; near = d; } else if (d < next) next = d;
    }
    return depth * smooth(-0.1, 0.55, Math.sqrt(next) - Math.sqrt(near)) * (1 - 0.2 * Math.sqrt(near));
  };
  return sloped(height, size * 0.02, (h) => 1 - 0.025 * (1 - h / depth));
}

const MAKERS = { scales, leather, folds };

// options: size, depth, flow, where(p, n) 0..1, clear [{at, r, soft}], strength, seed, pins.
export function pattern(name, mesh, options = {}) {
  const base = Object.hasOwn(PATTERNS, name) ? PATTERNS[name] : null;
  if (!base) throw new Error(`no pattern called ${name}`);
  const o = { ...base, flow: [0, -1, 0], clear: [], strength: 1, seed: 7, ...options };
  if (!(o.size >= LEAST_SIZE)) throw new Error(`pattern ${name}: size must be at least ${LEAST_SIZE}`);
  const read = MAKERS[name](mesh, o);
  const whole = !o.where && !o.clear.length && o.strength === 1;
  return {
    size: o.size, depth: o.depth, grain: o.grain,
    sample(p, n, out) {
      const w = whole ? 1 : presence(p, n, o.where, o.clear) * o.strength;
      if (w <= 0) { out[0] = out[1] = out[2] = out[3] = 0; out[4] = 1; return out; }
      read(p, n, out);
      if (w < 1) { for (let i = 0; i < 4; i++) out[i] *= w; out[4] = 1 + (out[4] - 1) * w; }
      return out;
    },
  };
}
