// Small things laid over a surface one by one (scales, tufts, feathers, grains, dents):
// evenly spread points on the mesh, each with its own directions along the surface, and a
// grid to find the ones near any point. They are placed in space, so no seam can cut them.
import { random } from './noise.js';

const unit = (x, y, z) => { const l = Math.sqrt(x * x + y * y + z * z) || 1; return [x / l, y / l, z / l]; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 0 inside a `clear` ball, 1 well outside, times where(p, n).
export function presence(p, n, where, clear) {
  let w = where ? where(p, n) : 1;
  for (const c of clear) {
    const soft = Math.max(1e-6, c.soft ?? c.r / 2);
    w *= smooth(c.r, c.r + soft, Math.hypot(p[0] - c.at[0], p[1] - c.at[1], p[2] - c.at[2]));
  }
  return w;
}

// Candidate points, spread by area: [x, y, z, nx, ny, nz].
function sample({ positions: P, normals: N, indices: I }, spacing, seed) {
  const out = [];
  for (let f = 0; f < I.length; f += 3) {
    const a = I[f] * 3, b = I[f + 1] * 3, c = I[f + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    const many = (area / (spacing * spacing)) * 6;
    for (let i = 0; i < Math.floor(many + random(f, 0, 1, seed)); i++) {
      let s = random(f, i, 2, seed), t = random(f, i, 3, seed);
      if (s + t > 1) { s = 1 - s; t = 1 - t; }
      const r = 1 - s - t;
      out.push([0, 1, 2].map((k) => P[a + k] * r + P[b + k] * s + P[c + k] * t)
        .concat(unit(...[0, 1, 2].map((k) => N[a + k] * r + N[b + k] * s + N[c + k] * t))));
    }
  }
  return out;
}

// spacing: about the distance between two. flow: [x, y, z] or (p, n) -> [x, y, z], the way
// they point. Returns them with the ones downstream first: each lies under the next.
export function layStamps(mesh, { spacing, flow = [0, -1, 0], where, clear = [], seed = 1, jitter = 0.12 }) {
  const way = typeof flow === 'function' ? flow : () => flow;
  const list = sample(mesh, spacing, seed).map((q) => {
    const p = q.slice(0, 3), n = q.slice(3);
    const w = way(p, n), along = w[0] * n[0] + w[1] * n[1] + w[2] * n[2];
    let f = [w[0] - n[0] * along, w[1] - n[1] * along, w[2] - n[2] * along];
    // Seen end on (the very top of a head), go towards the back.
    if (Math.hypot(...f) < 0.2) f = [-n[0] * -n[2], -n[1] * -n[2], -1 + n[2] * n[2]];
    f = unit(...f);
    return { p, n, f, order: p[0] * w[0] + p[1] * w[1] + p[2] * w[2] };
  });
  // Taken in rows across the flow, so that they sit in rows where the surface allows it.
  const row = (c) => Math.floor(c.order / (spacing * 0.82));
  list.sort((a, b) => row(a) - row(b) || a.p[0] - b.p[0] || a.p[2] - b.p[2] || a.p[1] - b.p[1]);
  const taken = [], cells = new Map(), least = spacing * 0.82;
  const key = (x, y, z) => ((x + 512) * 1024 + (y + 512)) * 1024 + z + 512;
  for (const c of list) {
    const [x, y, z] = c.p.map((v) => Math.floor(v / least));
    let free = true;
    for (let i = x - 1; free && i <= x + 1; i++) for (let j = y - 1; free && j <= y + 1; j++) for (let k = z - 1; free && k <= z + 1; k++) {
      for (const o of cells.get(key(i, j, k)) || []) {
        if (Math.hypot(o.p[0] - c.p[0], o.p[1] - c.p[1], o.p[2] - c.p[2]) < least
          && o.n[0] * c.n[0] + o.n[1] * c.n[1] + o.n[2] * c.n[2] > 0) { free = false; break; }
      }
    }
    if (!free) continue;
    const k = key(x, y, z);
    cells.has(k) ? cells.get(k).push(c) : cells.set(k, [c]);
    taken.push(c);
  }
  const out = [];
  taken.forEach((c, i) => {
    const w = presence(c.p, c.n, where, clear);
    if (w <= 0.35) return;
    const size = spacing * (1 + jitter * (random(i, 1, 0, seed) * 2 - 1)) * (0.55 + 0.45 * w);
    const [nx, ny, nz] = c.n, [fx, fy, fz] = c.f;
    out.push({ p: c.p, n: c.n, f: c.f, s: [fy * nz - fz * ny, fz * nx - fx * nz, fx * ny - fy * nx], size, rank: random(i, 2, 0, seed), order: c.order });
  });
  return out.sort((a, b) => b.order - a.order);
}

// find(x, y, z) -> the stamps that may reach the point, in the order they were laid.
export function stampGrid(stamps, reach) {
  const cell = Math.max(1e-6, stamps.reduce((m, s) => Math.max(m, s.size), 0) * reach);
  const cells = new Map();
  const key = (x, y, z) => ((x + 512) * 1024 + (y + 512)) * 1024 + z + 512;
  for (const s of stamps) {
    const r = s.size * reach, low = s.p.map((v) => Math.floor((v - r) / cell)), high = s.p.map((v) => Math.floor((v + r) / cell));
    for (let x = low[0]; x <= high[0]; x++) for (let y = low[1]; y <= high[1]; y++) for (let z = low[2]; z <= high[2]; z++) {
      const k = key(x, y, z);
      cells.has(k) ? cells.get(k).push(s) : cells.set(k, [s]);
    }
  }
  const none = [];
  return (x, y, z) => cells.get(key(Math.floor(x / cell), Math.floor(y / cell), Math.floor(z / cell))) || none;
}
