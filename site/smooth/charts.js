// Cuts a mesh into charts: patches that can each be laid flat from one direction without
// covering themselves.
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export function plane(axis) {
  const up = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const e1 = unit([up[1] * axis[2] - up[2] * axis[1], up[2] * axis[0] - up[0] * axis[2], up[0] * axis[1] - up[1] * axis[0]]);
  const e2 = [axis[1] * e1[2] - axis[2] * e1[1], axis[2] * e1[0] - axis[0] * e1[2], axis[0] * e1[1] - axis[1] * e1[0]];
  return [e1, e2];
}

function neighbours(indices) {
  const seen = new Map(), next = Array.from({ length: indices.length / 3 }, () => []);
  for (let f = 0; f < indices.length / 3; f++) for (let k = 0; k < 3; k++) {
    const a = indices[f * 3 + k], b = indices[f * 3 + ((k + 1) % 3)];
    const key = a < b ? a * 1e7 + b : b * 1e7 + a, other = seen.get(key);
    if (other === undefined) seen.set(key, f);
    else { next[f].push(other); next[other].push(f); }
  }
  return next;
}

// Do two flat triangles cover a common area? Touching along an edge does not count.
function overlap(a, b, slack) {
  for (const t of [a, b]) for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, x = t[j * 2 + 1] - t[i * 2 + 1], y = t[i * 2] - t[j * 2];
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let k = 0; k < 3; k++) {
      const p = a[k * 2] * x + a[k * 2 + 1] * y, q = b[k * 2] * x + b[k * 2 + 1] * y;
      a0 = Math.min(a0, p); a1 = Math.max(a1, p); b0 = Math.min(b0, q); b1 = Math.max(b1, q);
    }
    const eps = slack * Math.hypot(x, y);
    if (a1 <= b0 + eps || b1 <= a0 + eps) return false;
  }
  return true;
}

// Returns for each triangle its chart, and for each chart the direction it is seen from.
export function makeCharts(positions, indices, { angle = 62, late = 78, kind } = {}) {
  const count = indices.length / 3, next = neighbours(indices);
  const normals = [], areas = new Float64Array(count);
  let edges = 0;
  const at = (v) => [positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]];
  for (let f = 0; f < count; f++) {
    const a = at(indices[f * 3]), b = at(indices[f * 3 + 1]), c = at(indices[f * 3 + 2]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    areas[f] = Math.hypot(...n) / 2;
    normals.push(unit(n));
    edges += Math.hypot(...u);
  }
  const cell = (edges / count) * 2 || 1;
  // Slivers, far smaller than the usual triangle, ride along with whatever reaches them.
  const usual = areas.reduce((s, a) => s + a, 0) / (count || 1);
  // Small is not thin: a small whole triangle laid flat from the side would get almost no texels.
  const sliver = (f) => {
    if (areas[f] >= usual * 0.25) return false;
    const [a, b, c] = [0, 1, 2].map((k) => at(indices[f * 3 + k]));
    const longest = Math.max(...[[a, b], [b, c], [c, a]].map(([p, q]) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2));
    return areas[f] < longest * 0.04;
  };
  const chart = new Int32Array(count).fill(-1), charts = [];
  const flat = (f, [e1, e2]) => [0, 1, 2].flatMap((k) => { const p = at(indices[f * 3 + k]); return [dot(p, e1), dot(p, e2)]; });
  // Puts f into the chart if it faces the right way and lands on free ground.
  const tryAdd = (c, f, least) => {
    // A sliver may face any way, but only lands where it covers next to nothing of others.
    const ride = sliver(f) && c.faces.length > 0;
    if (kind && kind[f] !== c.kind) return false;
    const facing = dot(normals[f], c.axis);
    if (!ride && facing < least && areas[f] > 1e-12) return false;
    const t = flat(f, c.basis), keys = [];
    const x0 = Math.floor(Math.min(t[0], t[2], t[4]) / cell), x1 = Math.floor(Math.max(t[0], t[2], t[4]) / cell);
    const y0 = Math.floor(Math.min(t[1], t[3], t[5]) / cell), y1 = Math.floor(Math.max(t[1], t[3], t[5]) / cell);
    // A triangle over very many cells is kept in a plain list: the grid would overflow.
    const large = (x1 - x0 + 1) * (y1 - y0 + 1) > 256;
    const hits = (list) => list.some((other) => overlap(t, other, cell * (ride ? 0.02 : 6e-3)));
    if (hits(c.large)) return false;
    if (ride) {
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (hits(c.grid.get(x * 100003 + y) || [])) return false;
      chart[f] = c.id;
      c.faces.push(f);
      return true;
    }
    if (large) {
      if (hits(c.all)) return false;
      c.large.push(t);
    } else {
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
        const key = x * 100003 + y;
        if (hits(c.grid.get(key) || [])) return false;
        keys.push(key);
      }
      for (const key of keys) c.grid.has(key) ? c.grid.get(key).push(t) : c.grid.set(key, [t]);
    }
    c.all.push(t);
    chart[f] = c.id;
    c.faces.push(f);
    return true;
  };
  const order = Array.from({ length: count }, (_, f) => f).sort((a, b) => areas[b] - areas[a] || a - b);
  const least = Math.cos((angle * Math.PI) / 180);
  for (const seed of order) {
    // Big triangles come first, so a sliver left for last has no neighbour to join only when
    // its whole piece is slivers.
    if (chart[seed] >= 0) continue;
    const sum = [0, 0, 0];
    for (const f of [seed, ...next[seed], ...next[seed].flatMap((g) => next[g])]) if (dot(normals[f], normals[seed]) > 0.7) {
      for (let k = 0; k < 3; k++) sum[k] += normals[f][k] * areas[f];
    }
    const axis = unit(Math.hypot(...sum) > 0 ? sum : normals[seed]);
    const c = { id: charts.length, axis, basis: plane(axis), faces: [], grid: new Map(), large: [], all: [], kind: kind?.[seed] };
    charts.push(c);
    if (!tryAdd(c, seed, -1)) continue;
    for (let i = 0; i < c.faces.length; i++) for (const g of next[c.faces[i]]) if (chart[g] < 0) tryAdd(c, g, least);
  }
  // Scraps join a neighbour that can still see them.
  const small = charts.filter((c) => c.faces.length < 12).sort((a, b) => a.faces.length - b.faces.length);
  for (const c of small) for (const f of [...c.faces]) {
    for (const g of next[f]) {
      const to = charts[chart[g]];
      if (to !== c && to.faces.length >= c.faces.length && tryAdd(to, f, Math.cos((late * Math.PI) / 180))) {
        c.faces.splice(c.faces.indexOf(f), 1);
        break;
      }
    }
  }
  const used = charts.filter((c) => c.faces.length);
  used.forEach((c, i) => c.faces.forEach((f) => { chart[f] = i; }));
  return { chart, charts: used.map(({ axis, basis, faces }) => ({ axis, basis, faces })) };
}
