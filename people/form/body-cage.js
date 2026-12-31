// A net of four sided faces built by code: add corners and faces to one half, mirror, subdivide.
// A corner keeps where it was guessed (p), the point it is pushed out from (o) and bone weights.
export const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);

export function blend(list) {
  const out = {};
  for (const [w, k] of list) for (const [bone, v] of Object.entries(w)) out[bone] = (out[bone] || 0) + v * k;
  return out;
}

export function cage() {
  const verts = [], faces = [];
  const vert = (p, o, w, more = {}) => verts.push({ p: [...p], o: [...o], w, ...more }) - 1;
  const quad = (a, b, c, d, chart) => faces.push({ v: [a, b, c, d], chart, r: null });
  // Faces between two rows of the same length.
  const strip = (one, two, chart, { closed = true, skip, row } = {}) => {
    const n = closed ? one.length : one.length - 1;
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % one.length;
      if (!skip?.(i)) faces.push({ v: [one[i], one[j], two[j], two[i]], chart, r: row === undefined ? null : [row, row, row + 1, row + 1] });
    }
  };
  return { verts, faces, vert, quad, strip };
}

/** The other side. Corners on the middle plane are shared; "_l" bones become "_r". */
export function mirror({ verts, faces }) {
  const twins = new Map();
  const other = verts.map((v, i) => {
    if (Math.abs(v.p[0]) < 1e-9) return i;
    const flip = (q) => [-q[0], q[1], q[2]];
    const w = Object.fromEntries(Object.entries(v.w).map(([k, x]) => [k.replace(/_l$/, "_r"), x]));
    // The same finger's form seen from the other side, one shared function for all its corners.
    if (v.on && !twins.has(v.on)) twins.set(v.on, (x, y, z) => v.on(-x, y, z));
    return verts.push({ ...v, p: flip(v.p), o: flip(v.o), w, on: twins.get(v.on), right: true }) - 1;
  });
  for (const f of [...faces]) faces.push({ v: f.v.map((i) => other[i]).reverse(), chart: f.chart, right: true, r: f.r && [...f.r].reverse() });
}

function turnFace(f) { f.v.reverse(); if (f.r) f.r.reverse(); }

/** Every face turned the same way as its neighbours, and all of them out. */
export function orient(verts, faces) {
  const edges = new Map();
  const key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
  faces.forEach((f, i) => f.v.forEach((a, k) => {
    const id = key(a, f.v[(k + 1) % 4]);
    if (!edges.has(id)) edges.set(id, []);
    edges.get(id).push(i);
  }));
  const runs = (f, a, b) => f.v.some((v, k) => v === a && f.v[(k + 1) % 4] === b);
  const seen = new Uint8Array(faces.length);
  for (let start = 0; start < faces.length; start += 1) {
    if (seen[start]) continue;
    seen[start] = 1;
    const part = [start];
    for (let n = 0; n < part.length; n += 1) {
      const f = faces[part[n]];
      for (let k = 0; k < 4; k += 1) {
        const a = f.v[k], b = f.v[(k + 1) % 4];
        for (const j of edges.get(key(a, b))) {
          if (seen[j]) continue;
          seen[j] = 1;
          if (runs(faces[j], a, b)) turnFace(faces[j]);
          part.push(j);
        }
      }
    }
    let volume = 0;
    for (const i of part) {
      const [a, b, c, d] = faces[i].v.map((v) => verts[v].p);
      for (const [p, q, r] of [[a, b, c], [a, c, d]]) volume += p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0]);
    }
    if (volume < 0) for (const i of part) turnFace(faces[i]);
  }
  return edges;
}

// Edges that lie across a face from one another run in one strip, and are cut the same number
// of times. So each strip can be as fine as its place needs and every face stays four sided.
function strips({ verts, faces }) {
  const parent = new Map();
  const key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
  const find = (k) => { while (parent.get(k) !== k) { parent.set(k, parent.get(parent.get(k))); k = parent.get(k); } return k; };
  for (const f of faces) {
    const e = f.v.map((a, i) => key(a, f.v[(i + 1) % 4]));
    for (const k of e) if (!parent.has(k)) parent.set(k, k);
    for (const [a, b] of [[e[0], e[2]], [e[1], e[3]]]) parent.set(find(a), find(b));
  }
  const groups = new Map();
  for (const k of parent.keys()) {
    const [a, b] = k.split(",").map(Number), root = find(k);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push({ a: verts[a], b: verts[b], long: Math.hypot(...verts[a].p.map((v, i) => v - verts[b].p[i])) });
  }
  return { groups, of: (a, b) => find(key(a, b)) };
}

const mixRow = (r, u, v) => r[0] * (1 - u) * (1 - v) + r[1] * u * (1 - v) + r[2] * u * v + r[3] * (1 - u) * v;

/** Cuts the net so that it has about `quads` faces. `fine(edge)` under 1 asks for more there.
 *  `place` puts a new corner of a feature loop on its true curve. */
export function refine(net, { quads, fine, place, like }) {
  const { verts, faces } = net, { groups, of } = strips(net);
  const want = new Map([...groups].map(([k, list]) => {
    const sizes = list.map((e) => e.long / fine(e)).sort((a, b) => a - b);
    // A strip that crosses a place marked very fine is cut as that place asks.
    const sharp = list.some((e) => fine(e) < 0.2);
    return [k, sizes[sharp ? sizes.length - 1 : Math.floor(sizes.length * 0.7)]];
  }));
  const sides = faces.map((f) => [of(f.v[0], f.v[1]), of(f.v[1], f.v[2])]);
  // `like` is the count of cuts of an earlier net: every body then has the same corners.
  const kept = like && new Map([...groups.keys()].map((k, i) => [k, like[i]]));
  const cuts = (k, size) => (kept ? kept.get(k) : Math.min(8, Math.max(1, Math.round(want.get(k) / size))));
  let low = 0.001, high = 0.2;
  for (let i = 0; i < 30; i += 1) {
    const size = Math.sqrt(low * high);
    if (sides.reduce((s, [u, v]) => s + cuts(u, size) * cuts(v, size), 0) > quads) low = size; else high = size;
  }
  const used = [...groups.keys()].map((k) => cuts(k, high));
  const made = [...verts], edge = new Map();
  const between = (ids, shares) => {
    const vs = ids.map((i) => made[i]);
    const avg = (get) => get(vs[0]).map((_, k) => vs.reduce((s, v, i) => s + get(v)[k] * shares[i], 0));
    const out = {
      p: avg((v) => v.p), o: avg((v) => v.o), w: blend(vs.map((v, i) => [v.w, shares[i]])),
      calm: vs.reduce((s, v, i) => s + (v.calm ?? 1) * shares[i], 0),
      free: vs.some((v) => v.free), on: vs.every((v) => v.on === vs[0].on) ? vs[0].on : undefined, right: vs.every((v) => v.right || Math.abs(v.p[0]) < 1e-9),
    };
    const kind = vs[0].par?.[0];
    if (kind && vs.every((v) => v.par?.[0] === kind)) place(out, vs, shares);
    return made.push(out) - 1;
  };
  // The k-th of n points from a to b, the same one for both faces at the edge.
  const along = (a, b, k, n) => {
    if (k === 0) return a;
    if (k === n) return b;
    const [x, y, i] = a < b ? [a, b, k] : [b, a, n - k], id = `${x},${y},${i}`;
    if (!edge.has(id)) edge.set(id, between([x, y], [1 - i / n, i / n]));
    return edge.get(id);
  };
  const out = [];
  faces.forEach((f, at) => {
    const [a, b, c, d] = f.v, n = cuts(sides[at][0], high), m = cuts(sides[at][1], high);
    const grid = [];
    for (let j = 0; j <= m; j += 1) {
      grid.push([]);
      for (let i = 0; i <= n; i += 1) {
        const u = i / n, v = j / m;
        grid[j].push(j === 0 ? along(a, b, i, n) : j === m ? along(d, c, i, n) : i === 0 ? along(a, d, j, m) : i === n ? along(b, c, j, m)
          : between([a, b, c, d], [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v]));
      }
    }
    for (let j = 0; j < m; j += 1) for (let i = 0; i < n; i += 1) out.push({ v: [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]], chart: f.chart, right: f.right, r: f.r && [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([p, q]) => mixRow(f.r, p / n, q / m)) });
  });
  return { verts: made, faces: out, cuts: used };
}
