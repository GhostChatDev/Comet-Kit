// The skin of the clay as a light net of four-cornered faces, and its flat layout for the pictures.
import { clay, cloudReach, nearBy, wayOut } from "./clay-form.mjs";
import { lumps } from "./clay-hands.mjs";

const LUMP = 0.22; // cells: how uneven the body itself is, not only its picture

/** Surface net: one point in each cube the skin goes through, then moved onto the skin. { pos, nrm, quads }. */
export function netOf({ clouds, bounds }, cube) {
  const lo = bounds[0].map((v) => v - cube), hi = bounds[1].map((v) => v + cube); // empty cubes all round, or the net has holes
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cube) + 1), at = (i, j, k) => (k * n[1] + j) * n[0] + i, full = new Float32Array(n[0] * n[1] * n[2]);
  const by = nearBy(clouds, cloudReach), how = (x, y, z) => clay(by(x, y, z), x, y, z) - 0.5;
  for (let k = 0; k < n[2]; k += 1) for (let j = 0; j < n[1]; j += 1) for (let i = 0; i < n[0]; i += 1) full[at(i, j, k)] = how(lo[0] + i * cube, lo[1] + j * cube, lo[2] + k * cube);
  const point = new Int32Array(full.length).fill(-1), pos = [], nrm = [], quads = [];
  for (let k = 0; k + 1 < n[2]; k += 1) for (let j = 0; j + 1 < n[1]; j += 1) for (let i = 0; i + 1 < n[0]; i += 1) {
    const sum = [0, 0, 0];
    let cuts = 0;
    for (let e = 0; e < 12; e += 1) {
      const axis = e >> 2, [p, q] = [(axis + 1) % 3, (axis + 2) % 3], a = [0, 0, 0];
      a[p] = e & 1; a[q] = (e >> 1) & 1;
      const b = [...a]; b[axis] = 1;
      const va = full[at(i + a[0], j + a[1], k + a[2])], vb = full[at(i + b[0], j + b[1], k + b[2])];
      if (va > 0 === vb > 0) continue;
      a[axis] = va / (va - vb);
      cuts += 1;
      for (let c = 0; c < 3; c += 1) sum[c] += a[c];
    }
    if (!cuts) continue;
    let p = [i, j, k].map((v, c) => lo[c] + (v + sum[c] / cuts) * cube);
    for (let round = 0; round < 3; round += 1) { // onto the skin, but never out of its own neighbourhood
      const w = wayOut(by(...p), ...p), far = Math.max(-0.5, Math.min(0.5, how(...p) / Math.max(0.12, w[3]))) * cube;
      p = p.map((v, c) => v + w[c] * far);
    }
    const w = wayOut(by(...p), ...p), up = LUMP * lumps(p[0] / 5, p[1] / 5, p[2] / 5, 9);
    point[at(i, j, k)] = pos.length / 3;
    pos.push(...p.map((v, c) => v + w[c] * up));
    nrm.push(w[0], w[1], w[2]);
  }
  for (let k = 1; k + 1 < n[2]; k += 1) for (let j = 1; j + 1 < n[1]; j += 1) for (let i = 1; i + 1 < n[0]; i += 1) for (let axis = 0; axis < 3; axis += 1) {
    const step = [0, 0, 0]; step[axis] = 1;
    const here = full[at(i, j, k)] > 0, there = full[at(i + step[0], j + step[1], k + step[2])] > 0;
    if (here === there) continue;
    const c = (p, q) => { const o = [i, j, k]; o[(axis + 1) % 3] -= p; o[(axis + 2) % 3] -= q; return point[at(...o)]; };
    quads.push(here ? [c(1, 1), c(0, 1), c(0, 0), c(1, 0)] : [c(1, 0), c(0, 0), c(0, 1), c(1, 1)]);
  }
  return { pos, nrm, quads };
}

/** The net cut into patches that each look one way: { pos, nrm, tan, flat (place on its patch), idx, patches }. */
export function patchesOf({ pos, nrm, quads }) {
  const side = quads.map((q) => { // which of six ways a face looks
    const s = [0, 1, 2].map((c) => q.reduce((sum, v) => sum + nrm[v * 3 + c], 0)), axis = s.reduce((b, v, i) => (Math.abs(v) > Math.abs(s[b]) ? i : b), 0);
    return axis * 2 + (s[axis] < 0 ? 1 : 0);
  });
  const edges = new Map(), near = quads.map(() => []);
  quads.forEach((q, f) => q.forEach((a, i) => { const b = q[(i + 1) % 4], key = a < b ? `${a},${b}` : `${b},${a}`; if (edges.has(key)) { near[f].push(edges.get(key)); near[edges.get(key)].push(f); } else edges.set(key, f); }));
  for (let round = 0; round < 3; round += 1) quads.forEach((_, f) => { // a face goes with most of its neighbours
    const count = new Map();
    near[f].forEach((g) => count.set(side[g], (count.get(side[g]) || 0) + 1));
    for (const [s, many] of count) if (many >= 3 && s !== (side[f] ^ 1)) side[f] = s;
  });
  const patch = new Int32Array(quads.length).fill(-1), out = { pos: [], nrm: [], tan: [], flat: [], idx: [], patches: [] };
  quads.forEach((_, first) => {
    if (patch[first] >= 0) return;
    const list = [first], own = new Map(), s = side[first], axis = s >> 1, u = axis === 0 ? 2 : 0, v = axis === 1 ? 2 : 1;
    patch[first] = out.patches.length;
    for (let i = 0; i < list.length; i += 1) for (const g of near[list[i]]) if (patch[g] < 0 && side[g] === s) { patch[g] = out.patches.length; list.push(g); }
    const box = [Infinity, Infinity, -Infinity, -Infinity], from = out.pos.length / 3;
    const corner = (p) => {
      if (own.has(p)) return own.get(p);
      own.set(p, out.pos.length / 3);
      const P = [0, 1, 2].map((c) => pos[p * 3 + c]), N = [0, 1, 2].map((c) => nrm[p * 3 + c]), long = Math.hypot(...N.map((n, c) => (c === u ? 1 - n * n : -N[u] * n))) || 1;
      out.pos.push(...P); out.nrm.push(...N); out.flat.push(P[u], P[v]);
      out.tan.push(...N.map((n, c) => ((c === u ? 1 : 0) - N[u] * n) / long));
      box[0] = Math.min(box[0], P[u]); box[1] = Math.min(box[1], P[v]); box[2] = Math.max(box[2], P[u]); box[3] = Math.max(box[3], P[v]);
      return own.get(p);
    };
    for (const f of list) { const [a, b, c, d] = quads[f].map(corner); out.idx.push(a, b, c, a, c, d); }
    out.patches.push({ from, to: out.pos.length / 3, box });
  });
  return out;
}

/** Lays all patches of all nets on one square picture of `size` dots, as big as they fit. Sets each net's `uv`. */
export function layOut(nets, size, gap = 3) {
  const all = nets.flatMap((net) => net.patches.map((p) => ({ net, ...p, w: p.box[2] - p.box[0], h: p.box[3] - p.box[1] }))).sort((a, b) => b.h - a.h);
  const place = (scale) => {
    let x = 0, y = 0, row = 0;
    for (const p of all) {
      const w = Math.ceil(p.w * scale) + 2 * gap, h = Math.ceil(p.h * scale) + 2 * gap;
      if (x + w > size) [x, y, row] = [0, y + row, 0];
      [p.x, p.y] = [x + gap, y + gap];
      x += w; row = Math.max(row, h);
      if (w > size || y + row > size) return false;
    }
    return true;
  };
  let low = 0.1, high = 64;
  for (let i = 0; i < 24; i += 1) { const mid = (low + high) / 2; if (place(mid)) low = mid; else high = mid; }
  place(low);
  for (const net of nets) net.uv = new Float32Array(net.flat.length);
  for (const { net, from, to, box, x, y } of all) for (let i = from; i < to; i += 1) {
    net.uv[i * 2] = (x + (net.flat[i * 2] - box[0]) * low) / size;
    net.uv[i * 2 + 1] = (y + (net.flat[i * 2 + 1] - box[1]) * low) / size;
  }
  return low;
}
