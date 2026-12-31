// Scales in rows that follow the body. A chain is a line of points with the row length at
// each: the place is turned into (round the line, along it), so the rows run with the limb and
// grow smaller where the chain says so (toward the face, the fingers, the tail's tip).
import { hash, noise, smooth } from "./bake-noise.js";

function chain(points, { round, mirror, belly }) {
  const links = [];
  let v = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay, az, sa, ra] = points[i - 1], [bx, by, bz, sb, rb] = points[i];
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz), tx = dx / len, ty = dy / len, tz = dz / len;
    // e1 is x made square to the line; e2 = t x e1 looks to the front or under side.
    let ex = 1 - tx * tx, ey = -tx * ty, ez = -tx * tz;
    const el = Math.hypot(ex, ey, ez); ex /= el; ey /= el; ez /= el;
    const fx = ty * ez - tz * ey, fy = tz * ex - tx * ez, fz = tx * ey - ty * ex;
    links.push({ ax, ay, az, tx, ty, tz, ex, ey, ez, fx, fy, fz, len, sa, sb, ra, rb, v });
    v += Math.abs(sb - sa) < 1e-6 ? len / sa : (len / (sb - sa)) * Math.log(sb / sa);
  }
  return { links, round, mirror, belly };
}

const spine = chain([[0, 1.65, 0.36, 0.013, 0.05], [0, 1.70, 0.15, 0.019, 0.09], [0, 1.69, 0.04, 0.026, 0.11], [0, 1.52, -0.01, 0.033, 0.1],
  [0, 1.30, -0.01, 0.052, 0.19], [0, 0.95, -0.04, 0.05, 0.16], [0, 0.73, -0.30, 0.046, 0.09], [0, 0.42, -0.44, 0.038, 0.07],
  [0.08, 0.17, -0.55, 0.028, 0.05], [0.45, 0.06, -0.56, 0.015, 0.015]], { round: 32, belly: 0.95 });
const arm = chain([[0.24, 1.43, -0.02, 0.040, 0.1], [0.425, 1.14, -0.035, 0.032, 0.068], [0.525, 0.90, 0.065, 0.022, 0.045],
  [0.557, 0.80, 0.085, 0.015, 0.045], [0.56, 0.70, 0.09, 0.012, 0.03]], { round: 22, mirror: true });
const leg = chain([[0.12, 0.98, -0.02, 0.046, 0.12], [0.195, 0.58, 0.105, 0.036, 0.075], [0.215, 0.24, -0.075, 0.025, 0.045],
  [0.222, 0.06, 0.045, 0.019, 0.05], [0.228, 0.025, 0.21, 0.014, 0.025]], { round: 22, mirror: true });
const CHAINS = [spine, arm, leg];

/** Which chain holds this place, and by which of its links. */
export function locate(x, y, z) {
  let best = 1e9, out = null;
  for (const c of CHAINS) {
    const px = c.mirror ? Math.abs(x) : x;
    for (const L of c.links) {
      const rx = px - L.ax, ry = y - L.ay, rz = z - L.az;
      let s = rx * L.tx + ry * L.ty + rz * L.tz;
      s = s < 0 ? 0 : s > L.len ? L.len : s;
      const d = Math.hypot(rx - L.tx * s, ry - L.ty * s, rz - L.tz * s) - (L.ra + (L.rb - L.ra) * (s / L.len));
      if (d < best) { best = d; out = { chain: c, link: L, flip: px !== x }; }
    }
  }
  return out;
}

/**
 * The scale under a place: out.h is its height 0..1, out.id a number of its own, out.belly
 * 0..1 where the broad under plates are, out.size the row length there.
 */
export function scaleAt({ chain: c, link: L, flip }, x, y, z, out) {
  const rx = (flip ? -x : x) - L.ax, ry = y - L.ay, rz = z - L.az;
  const s = rx * L.tx + ry * L.ty + rz * L.tz, t = Math.min(1, Math.max(0, s / L.len));
  const size = L.sa + (L.sb - L.sa) * t;
  const v = L.v + (Math.abs(L.sb - L.sa) < 1e-6 ? s / L.sa : (L.len / (L.sb - L.sa)) * Math.log(Math.max(L.sa * 0.5, L.sa + ((L.sb - L.sa) * s) / L.len) / L.sa));
  const a = rx * L.ex + ry * L.ey + rz * L.ez, b = rx * L.fx + ry * L.fy + rz * L.fz;
  const angle = Math.atan2(b, a), u = (angle / (2 * Math.PI)) * c.round;
  out.size = size;
  out.belly = c.belly ? smooth(c.belly + 0.05, c.belly - 0.05, Math.abs(angle - Math.PI / 2)) : 0;
  let h = 0, id = 0;
  if (out.belly < 1) {
    // Rows overlap like tiles: each scale rises to its free edge, which lies on the next row.
    const wob = noise(x * 23, y * 23, z * 23) - 0.5;
    const q = v + wob * 0.5;
    const row = Math.floor(q);
    for (let r = row - 1; r <= row; r++) {
      const shift = (r & 1) * 0.5 + (hash(r, 3, 5) - 0.5) * 0.25;
      const col = Math.round(u + wob * 0.3 - shift), k = ((col % c.round) + c.round) % c.round;
      const du = (u + wob * 0.3 - shift - col) / 0.60, along = (q - r) / (1.2 + 0.3 * hash(k, r, 9));
      if (along < 0 || along > 1) continue;
      // Round at the free end, narrow at the root.
      const e = along > 0.5 ? (2 * along - 1) ** 2 : (1 - 2 * along) ** 4 * 0.6;
      const edge = 1 - du * du - e;
      if (edge <= 0) continue;
      const here = (0.25 + 0.75 * along) * Math.min(1, edge * 2.6) ** 0.55 * (1 - 0.18 * Math.max(0, 1 - Math.abs(du) * 4));
      if (here > h) { h = here; id = hash(k, r, 17); }
    }
  }
  if (out.belly > 0) {
    const q = v * 0.72 + (noise(x * 9, y * 9, z * 9) - 0.5) * 0.25, f = q - Math.floor(q);
    // Broad rounded ridges, each lapping the next a little.
    const plate = (0.55 + 0.45 * f) * Math.sqrt(Math.sin(Math.PI * Math.min(0.985, Math.max(0.015, f))));
    h += (plate - h) * out.belly;
    id += (hash(Math.floor(q), 1, 2) - id) * out.belly;
  }
  out.h = h;
  out.id = id;
  return out;
}
