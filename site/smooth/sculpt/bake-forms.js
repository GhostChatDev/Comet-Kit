// The large forms of the sculpt: what changes the outline, so it is in the net as well as in
// the pictures. Plates with a bevelled edge and a raised trim, folds pulled from pins, grooves.
import { smooth } from "./bake-noise.js";

const { max, min, hypot, sin, atan2, exp, abs } = Math;

/** A plate or strap that lies on `parent`: `region` cuts its outline. */
export function shell(parent, region, { thick, sink = 0.012, bevel = 0.012, trim = 0, wide = 0.016 }) {
  return (x, y, z) => {
    const r = region(x, y, z);
    // Outside its outline the outline itself is a floor: the parent need not be asked.
    if (r > 0.09) return r;
    const p = parent(x, y, z), e = -r;
    // A raised band along the edge, its sides no steeper than the net can follow.
    const half = wide / 2, t = thick + (trim ? trim * min(1, max(0, 1.7 * (1 - abs(e - half) / half))) : 0);
    // The bevel is a slant cut off the edge, so the distance stays true.
    return max(p - t, r, (p - t + bevel + r) * 0.75, -(p + sink));
  };
}

/** Folds of a cloth pulled from `pins` [x, y, z, rays, depth, reach]: they spread and die out. */
export function pulled(pins, x, y, z) {
  let h = 0;
  for (const [px, py, pz, rays, depth, reach] of pins) {
    const dx = x - px, dy = y - py, dz = z - pz, q = dx * dx + dy * dy + dz * dz;
    if (q > 4 * reach * reach) continue;
    const r = Math.sqrt(q);
    const a = atan2(dy, Math.sqrt(dx * dx + dz * dz) * (dx < 0 ? -1 : 1));
    const wave = sin(a * rays + r * 17 + px * 40);
    // Sharp ridges with round valleys, as cloth creases.
    h += depth * (0.35 * wave - 1.3 * (abs(wave) - 0.55)) * smooth(0.015, 0.09, r) * exp(-((r / reach) ** 2));
  }
  return h;
}

const WRAP_PINS = [[0, 0.875, 0.13, 7, 0.0075, 0.2], [0.17, 0.985, 0.08, 6, 0.0055, 0.17], [-0.17, 0.985, 0.08, 6, 0.0055, 0.17],
  [0, 0.90, -0.17, 6, 0.006, 0.2], [0.19, 0.71, 0.13, 8, 0.0045, 0.1], [-0.19, 0.71, 0.13, 8, 0.0045, 0.1]];

export function wrapShell(parent, region) {
  return (x, y, z) => {
    const r = region(x, y, z);
    if (r > 0.09) return r;
    const p = parent(x, y, z);
    const t = 0.016 + pulled(WRAP_PINS, x, y, z);
    return max(p - t, r, (p - t + 0.009 + r) * 0.75, -(p + 0.015));
  };
}

/** The hanging cloth, front and back: hung from two pins at the belt, with a cut hem. */
export function tabardShape(region, under) {
  return (x, y, z) => {
    const far = max(abs(x) - 0.14, y - 1.02, 0.585 - y, abs(z) - 0.31);
    if (far > 0.01) return far;
    const front = z > 0, down = smooth(1.0, 0.62, y);
    const bend = (front ? 0.038 : -0.036) + (front ? 0.035 : -0.045) * down + pulled([[0.085, 0.99, front ? 0.16 : -0.155, 8, 0.006, 0.4], [-0.085, 0.99, front ? 0.16 : -0.155, 8, 0.006, 0.4]], x, y, z)
      + 0.011 * down * sin(x * 62 + 0.8) - (front ? 7 : -7) * x * x * 0.55;
    const d = region(x, y, z - bend);
    // Two points at the foot.
    const hem = 0.615 + 0.06 * (1 - abs(abs(x) - 0.055) / 0.055);
    const v = max(d, hem - y, y - 0.978);
    // Never into the legs.
    return (v > 0.015 ? v : max(v, -(under(x, y, z) - 0.02))) * 0.85;
  };
}

/** Distance to a line of points, for grooves. */
export function toLine(points, x, y, z) {
  let best = 1e9;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay, az] = points[i - 1], [bx, by, bz] = points[i];
    const ux = bx - ax, uy = by - ay, uz = bz - az, px = x - ax, py = y - ay, pz = z - az;
    const t = min(1, max(0, (px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz)));
    best = min(best, hypot(px - ux * t, py - uy * t, pz - uz * t));
  }
  return best;
}

export const MOUTH = [[0, 1.643, 0.372], [0.04, 1.640, 0.33], [0.057, 1.644, 0.26], [0.068, 1.640, 0.19], [0.085, 1.632, 0.145], [0.092, 1.648, 0.115]];

export function skinShape(base) {
  return (x, y, z) => {
    let d = base(x, y, z);
    if (y > 1.56 && z > 0.07 && d < 0.03) {
      const l = toLine(MOUTH, abs(x), y, z);
      if (l < 0.016) d += 0.0085 * (1 - l / 0.016) ** 2;
    }
    return d;
  };
}
