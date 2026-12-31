// Meshes of hair: sheets and ribbons with uv along the strand, normals out, tangents along it.
import { add, sub, unit, cross, dot } from "./body-loft.js";
import { ORIGIN } from "./hair-flow.js";

const { sin, PI, max, min } = Math;

export function builder(F, info = {}) {
  const centre = F.world(ORIGIN);
  const turn = info.kind !== "cloth" && info.kind !== "brow";
  const positions = [], uv = [], indices = [], tangents = [], normals = [];
  // rows: [along][across] world points; uvAt(i, j) gives [along, across] in the picture.
  const grid = (rows, uvAt, outward, closed = false, round = info.round || 0) => {
    const R = rows.length, C = rows[0].length, first = positions.length / 3;
    const at = (j, i) => rows[max(0, min(R - 1, j))][closed ? (i + C) % C : max(0, min(C - 1, i))];
    const ns = [], ts = [];
    // A lock may hang over: which side is out is decided once for the whole of it.
    let whole = 0;
    if (info.tucked) for (let j = 0; j + 1 < R; j += 1) for (let i = 0; i + 1 < C; i += 1) {
      const n = cross(sub(at(j + 1, i), at(j, i)), sub(at(j, i + 1), at(j, i)));
      whole += dot(n, unit(outward(rows[j][i], j, i)));
    }
    let hand = 0, lo = 1e9, hi = -1e9;
    for (let j = 0; j < R; j += 1) for (let i = 0; i < C; i += 1) {
      const i0 = closed ? i - 1 : max(0, i - 1), i1 = closed ? i + 1 : min(C - 1, i + 1), j0 = max(0, j - 1), j1 = min(R - 1, j + 1);
      let down = sub(at(j1, i), at(j0, i)), over = sub(at(j, i1), at(j, i0));
      // Where a row shrinks to a point, its neighbour says which way it ran.
      if (Math.hypot(...over) < 1e-7) over = sub(at(j > 0 ? j - 1 : 1, i1), at(j > 0 ? j - 1 : 1, i0));
      const away = outward(rows[j][i], j, i);
      let n = unit(cross(down, over));
      if ((whole || dot(n, away)) < 0) n = [-n[0], -n[1], -n[2]];
      if (!Number.isFinite(n[0]) || Math.hypot(...n) < 0.5) n = unit(away);
      // Locks shade as parts of one head of hair, not each as its own strip.
      // A soft mass like a beard is lit as one surface: the skin's own slope under it.
      if (info.normalAt) n = info.normalAt(rows[j][i]);
      else if (round) n = unit(add(n.map((v) => v * (1 - round)), unit(sub(rows[j][i], centre)), round));
      // How the picture runs over the grid says which way u and v point.
      const a = uvAt(i0, j), b = uvAt(i1, j), c = uvAt(i, j0), d = uvAt(i, j1);
      const du1 = b[0] - a[0], dv1 = b[1] - a[1], du2 = d[0] - c[0], dv2 = d[1] - c[1], det = du1 * dv2 - du2 * dv1 || 1e-9;
      const pu = [0, 1, 2].map((k) => (over[k] * dv2 - down[k] * dv1) / det), pv = [0, 1, 2].map((k) => (down[k] * du1 - over[k] * du2) / det);
      const t = unit(sub(pu, n.map((v) => v * dot(pu, n))));
      hand -= dot(cross(n, t), unit(pv));
      ns.push(n); ts.push(t);
      lo = min(lo, uvAt(i, j)[1], uvAt(closed ? i + 1 : i, j)[1]); hi = max(hi, uvAt(i, j)[1], uvAt(closed ? i + 1 : i, j)[1]);
    }
    // The tucked rim of a lock looks sideways, but is lit half like the lock beside it: no dark saw.
    if (info.tucked && !closed && C > 3) for (let j = 0; j < R; j += 1) for (const [e, near] of [[0, 1], [C - 1, C - 2]]) {
      ns[j * C + e] = unit(add(ns[j * C + near].map((v) => v * 1.3), ns[j * C + e]));
    }
    // glTF wants the second tangent against v. Strands may be turned over to suit that.
    const flip = turn && hand < 0;
    const W = closed ? C + 1 : C;
    for (let j = 0; j < R; j += 1) for (let i = 0; i < W; i += 1) {
      const [u, v] = uvAt(i, j);
      positions.push(...rows[j][i % C]);
      normals.push(...ns[j * C + (i % C)]);
      tangents.push(...ts[j * C + (i % C)]);
      uv.push(u, flip ? lo + hi - v : v);
    }
    for (let j = 0; j + 1 < R; j += 1) for (let i = 0; i + 1 < W; i += 1) {
      const a = first + j * W + i, b = a + 1, c = a + W + 1, d = a + W;
      // A face is seen from the side its normals point to, as glTF and Godot read the winding.
      for (const t of [[a, b, c], [a, c, d]]) {
        // Judged on the rounded numbers that are saved, or a thin edge-on face could turn over.
        const [p, q, r] = t.map((v) => positions.slice(v * 3, v * 3 + 3).map(Math.fround));
        const face = cross(sub(q, p), sub(r, p)), sum = [0, 1, 2].map((k) => Math.fround(normals[t[0] * 3 + k]) + Math.fround(normals[t[1] * 3 + k]) + Math.fround(normals[t[2] * 3 + k]));
        indices.push(t[0], ...(dot(face, sum) < 0 ? [t[2], t[1]] : [t[1], t[2]]));
      }
    }
  };
  const outOfHead = (p) => sub(p, centre);
  const done = () => ({
    positions: Float32Array.from(positions), normals: Float32Array.from(normals), tangents: Float32Array.from(tangents),
    uv: Float32Array.from(uv), indices: Uint32Array.from(indices), both: true, alphaTest: 0.5, ...info,
  });
  return { grid, done, outOfHead, count: () => indices.length / 3 };
}

/** A hair surface from surface(u, t). tile: how often the picture repeats across and along. */
export function sheet(F, out, at, { across = 48, along = 16, tile = [1, 1], closed = false, t = [0, 1], shift = 0 } = {}) {
  const rows = [];
  for (let j = 0; j <= along; j += 1) {
    const row = [];
    for (let i = 0; i < across + (closed ? 0 : 1); i += 1) row.push(F.world(at(i / across, t[0] + ((t[1] - t[0]) * j) / along)));
    rows.push(row);
  }
  out.grid(rows, (i, j) => [(j / along) * tile[1], (i / across) * tile[0] + shift], (p) => out.outOfHead(p), closed);
}

/** One lock as a bent ribbon along path(t). width(t) in head units, arch lifts its middle. */
export function ribbon(F, out, path, { width = 0.05, segs = 14, cols = 3, arch = 0.25, window = [0, 0.25], tip = 0.15, root = 0.6, away } = {}) {
  const rows = [], mids = [];
  for (let j = 0; j <= segs; j += 1) {
    const t = j / segs, p = path(t), ahead = unit(sub(path(min(1, t + 0.03)), path(max(0, t - 0.03))));
    const n = away ? unit(sub(p, away(t))) : unit(sub(p, ORIGIN));
    const side = unit(cross(ahead, n)), up = unit(cross(side, ahead));
    const w = width * (t < 0.2 ? root + (1 - root) * (t / 0.2) : 1) * (1 - (1 - tip) * max(0, (t - 0.45) / 0.55) ** 1.7);
    mids.push(F.world(p));
    rows.push(Array.from({ length: cols + 1 }, (_, i) => {
      const s = (i / cols) * 2 - 1;
      return F.world(add(add(p, side, (s * w) / 2), up, arch * w * (1 - s * s)));
    }));
  }
  out.grid(rows, (i, j) => [j / segs, window[0] + ((window[1] - window[0]) * i) / cols], (p, j) => (away ? sub(p, F.world(away(j / segs))) : out.outOfHead(p)));
}

/** A closed tube along path(t), for a knot, a coil or a tie. */
export function tube(F, out, path, radius, { segs = 24, round = 12, tile = [1, 1] } = {}) {
  const rows = [], mids = [];
  let keep = [0, 1, 0];
  for (let j = 0; j <= segs; j += 1) {
    const t = j / segs, p = path(t), ahead = unit(sub(path(min(1, t + 0.01)), path(max(0, t - 0.01))));
    const s = unit(cross(ahead, keep)), u = unit(cross(s, ahead));
    keep = u;
    mids.push(F.world(p));
    const r = typeof radius === "function" ? radius(t) : radius;
    rows.push(Array.from({ length: round }, (_, i) => {
      const a = (i / round) * PI * 2;
      return F.world(add(add(p, s, Math.cos(a) * r), u, sin(a) * r));
    }));
  }
  out.grid(rows, (i, j) => [(j / segs) * tile[1], (i / round) * tile[0]], (p, j) => sub(p, mids[j]), true, 0);
}
