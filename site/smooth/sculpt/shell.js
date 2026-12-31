// A piece of clothing that is a sheet of its own: skirt, coat tail, cape, hat, plate. Its form is a
// formula at(u, v) -> place in metres, so its net is a plain grid and its fine folds are baked from the
// same formula. It has a thickness: an outside, an inside and an edge between.
import { texels } from "./skin-bake.js";
import { addTangents } from "../tangents.js";
import { fillRound } from "../raster.js";

const { max, min, round, hypot } = Math;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, along = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
// Where the outside, the edge and the inside lie in the picture.
const OUT = 0.76, IN = 0.8, SIDE = 0.015;

/**
 * at(u, v): the outside, u round (0 to 1), v from the top (0) to the hem (1).
 * paint(p, u, v): { colour, rough, bump, metal }. shade(u, v): 0 dark to 1 open.
 * bones(p, u, v): [[bone, share], ...]. closed: u runs all the way round. thick: metres.
 * steps: the rows of the net, 0 to 1, when they should not lie evenly. even: heights v at which the cloth is measured
 * round the body, so that the columns gather where it folds.
 */
export function shell({ name, kind = "wear", at, paint, shade = () => 1, bones, around = 40, rows = 12, steps, even, closed = true, thick = 0.003, size = 512, metal = false, light = false }) {
  // The net for phones: two thirds of the columns and rows.
  if (light) { around = max(10, round(around * 0.66)); rows = max(4, round(rows * 0.66)); }
  const vs = steps || Array.from({ length: rows + 1 }, (_, j) => j / rows), us = even ? gathered(at, even, around) : Array.from({ length: around + 1 }, (_, i) => i / around);
  const e = 0.0015, wrap = (u) => (closed ? u - Math.floor(u) : min(1, max(0, u))), place = (u, v) => at(wrap(u), min(1, max(0, v)));
  // Slopes of the sheet: one sided at its ends.
  const slopes = (u, v) => {
    const u0 = closed ? u - e : max(0, u - e), u1 = closed ? u + e : min(1, u + e), v0 = max(0, v - e), v1 = min(1, v + e);
    return [sub(place(u1, v), place(u0, v)).map((x) => x / (u1 - u0)), sub(place(u, v1), place(u, v0)).map((x) => x / (v1 - v0))];
  };
  // Which way is out: away from the middle of the piece.
  const spots = [0.1, 0.3, 0.5, 0.7, 0.9].flatMap((u) => [0.3, 0.6, 0.9].map((v) => [u, v])), middle = [0, 1, 2].map((k) => spots.reduce((s, [u, v]) => s + at(u, v)[k] / spots.length, 0));
  const raw = (u, v) => { const [a, b] = slopes(u, v), n = cross(b, a); return hypot(...n) < 1e-9 ? null : unit(n); };
  const flip = spots.reduce((s, [u, v]) => { const n = raw(u, v), d = sub(at(u, v), middle); return n ? s + n[0] * d[0] + n[1] * d[1] + n[2] * d[2] : s; }, 0) < 0 ? -1 : 1;
  // At a pole the sheet has no slope of its own: it is read a little further out.
  const normal = (u, v) => (raw(u, v) || raw(u, max(0.012, v < 0.5 ? v + 0.012 : v - 0.012)) || [0, 1, 0]).map((x) => x * flip);

  const positions = [], normals = [], uv = [], indices = [], spot = [], weights = [];
  const put = (p, n, a, b, u, v, side) => { positions.push(...p); normals.push(...n); uv.push(a, b); spot.push(u, v, side); weights.push(bones(p, u, v)); return positions.length / 3 - 1; };
  const quad = (a, b, c, d) => (flip > 0 ? indices.push(a, b, c, a, c, d) : indices.push(a, c, b, a, d, c));
  const U = (u) => SIDE + (1 - 2 * SIDE) * u, grid = [], inside = [];
  for (const v of vs) {
    grid.push(us.map((u) => put(place(closed && u === 1 ? 0 : u, v), normal(u, v), U(u), 0.004 + (OUT - 0.004) * v, u, v, 0)));
    if (thick) inside.push(us.map((u) => { const n = normal(u, v); return put(along(place(closed && u === 1 ? 0 : u, v), n, -thick), n.map((x) => -x), U(u), 0.996 - (0.996 - IN) * v, u, v, 1); }));
  }
  for (let j = 0; j + 1 < vs.length; j += 1) for (let i = 0; i < around; i += 1) {
    quad(grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1]);
    if (thick) quad(inside[j][i], inside[j][i + 1], inside[j + 1][i + 1], inside[j + 1][i]);
  }
  if (thick) {
    // The edge: down at the hem, and up the sides of a sheet that is open.
    const rim = (list, away, uvAt, turn) => {
      const pair = list.map(([o, i, u, v], k) => { const n = away(k), at3 = (q) => positions.slice(q * 3, q * 3 + 3); return [put(at3(o), n, ...uvAt(u, v, 0), u, v, 2), put(at3(i), n, ...uvAt(u, v, 1), u, v, 2)]; });
      for (let k = 0; k + 1 < pair.length; k += 1) (turn ? quad(pair[k][0], pair[k + 1][0], pair[k + 1][1], pair[k][1]) : quad(pair[k][0], pair[k][1], pair[k + 1][1], pair[k + 1][0]));
    };
    const last = vs.length - 1;
    rim(us.map((u, i) => [grid[last][i], inside[last][i], u, 1]), (i) => unit(slopes(us[i], 1)[1]), (u, v, s) => [U(u), s ? IN : OUT]);
    if (!closed) for (const [i, u, s] of [[0, 0, -1], [around, 1, 1]]) rim(vs.map((v, j) => [grid[j][i], inside[j][i], u, v]), (j) => unit(slopes(u, vs[j])[0].map((x) => x * s)), (_, v, t) => [u ? 1 - SIDE * (t ? 0.2 : 1) : SIDE * (t ? 0.2 : 1), 0.004 + (OUT - 0.004) * v], s > 0);
  }
  const mesh = addTangents({ positions: Float32Array.from(positions), normals: Float32Array.from(normals), uv: Float32Array.from(uv), indices: Uint32Array.from(indices) });
  const maps = size ? bake(mesh, spot, { size, slopes, flip, place, paint, shade }) : {};
  return { ...mesh, ...maps, kind, name, weights, metal, shine: 0.02 };
}

/** Columns that lie evenly along the cloth itself, not along the angle: a deep fold gets as many as its walls are long. */
function gathered(at, heights, around) {
  const many = around * 8, long = [0]; let last = heights.map((v) => at(0, v));
  for (let i = 1; i <= many; i += 1) { const now = heights.map((v) => at(i / many, v)); long.push(long[i - 1] + now.reduce((s, p, k) => s + hypot(...sub(p, last[k])), 0)); last = now; }
  let k = 0;
  return Array.from({ length: around + 1 }, (_, i) => { const want = (i / around) * long[many]; while (k < many - 1 && long[k + 1] < want) k += 1; return min(1, (k + (want - long[k]) / (long[k + 1] - long[k] || 1)) / many); });
}

function bake(mesh, spot, { size, slopes, flip, place, paint, shade }) {
  const n2 = size * size, colour = new Uint8Array(n2 * 3), bumps = new Uint8Array(n2 * 3), orm = new Uint8Array(n2 * 3), filled = new Uint8Array(n2), d = 0.7 / size;
  // The sheet's places and slopes are kept on a grid and read between: the form is asked thousands of times, not millions.
  const wide = min(384, max(96, round(size * 0.75))), kept = new Float32Array((wide + 1) * (wide + 1) * 9), have = new Uint8Array((wide + 1) * (wide + 1));
  const sheet = (u, v) => {
    const x = min(wide - 1e-6, max(0, u * wide)), y = min(wide - 1e-6, max(0, v * wide)), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, out = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let q = 0; q < 4; q += 1) {
      const I = i + (q & 1), J = j + (q >> 1), c = J * (wide + 1) + I, k = (q & 1 ? a : 1 - a) * (q >> 1 ? b : 1 - b);
      if (!have[c]) { const [s, t] = slopes(I / wide, J / wide); kept.set([...place(I / wide, J / wide), ...s, ...t], c * 9); have[c] = 1; }
      for (let n = 0; n < 9; n += 1) out[n] += kept[c * 9 + n] * k;
    }
    return out;
  };
  const spotAt = (u, v) => sheet(u, v).slice(0, 3);
  texels(mesh, size, filled, (i, t, ids, w) => {
    const mix = (arr, wide) => Array.from({ length: wide }, (_, k) => w[0] * arr[ids[0] * wide + k] + w[1] * arr[ids[1] * wide + k] + w[2] * arr[ids[2] * wide + k]);
    const [u, v] = mix(spot, 3).map((x) => min(1, max(0, x))), side = spot[ids[0] * 3 + 2], got9 = sheet(u, v), p = got9.slice(0, 3), here = paint(p, u, v);
    const n = unit(mix(mesh.normals, 3)), t4 = mix(mesh.tangents, 4), k = t4[0] * n[0] + t4[1] * n[1] + t4[2] * n[2], T = unit([0, 1, 2].map((q) => t4[q] - n[q] * k)), B = cross(n, T).map((x) => x * mesh.tangents[ids[0] * 4 + 3]);
    let real = n, open = side === 1 ? 0.34 : side === 2 ? 0.9 : shade(u, v);
    if (side === 0) {
      // The folds' own slope, and on it the relief of cloth and seams.
      const a = got9.slice(3, 6), b = got9.slice(6), N = cross(b, a).map((x) => x * flip);
      if (hypot(...N) > 1e-9) {
        const m = unit(N), bu = (paint(spotAt(min(1, u + d), v), min(1, u + d), v).bump - here.bump) / d, bv = (paint(spotAt(u, min(1, v + d)), u, min(1, v + d)).bump - here.bump) / d;
        const got = cross(along(b, m, bv), along(a, m, bu)).map((x) => x * flip);
        real = unit(got);
      }
    }
    const dot = (a) => real[0] * a[0] + real[1] * a[1] + real[2] * a[2], out = unit([dot(T), dot(B), max(0.2, dot(n))]), warm = [open ** 0.62, open ** 0.68, open ** 0.7];
    for (let q = 0; q < 3; q += 1) { colour[i * 3 + q] = max(0, min(255, here.colour[q] * warm[q] + 0.5)); bumps[i * 3 + q] = (out[q] + 1) * 127.5 + 0.5; }
    orm.set([255, round(here.rough * 255), round((here.metal || 0) * 255)], i * 3);
  });
  fillRound(colour, filled, size); fillRound(bumps, filled, size, [128, 128, 255]); fillRound(orm, filled, size);
  const pic = (rgb) => ({ w: size, h: size, rgb });
  return { map: pic(colour), normalMap: pic(bumps), roughMap: pic(orm) };
}

/** The piece on both sides of the body, as one mesh with one set of pictures. */
export function pair(mesh) {
  const flipX = (a, wide) => Array.from(a, (v, i) => (i % wide === 0 ? -v : v)), other = (bone) => bone.replace(/_l$/, "_r"), n = mesh.positions.length / 3;
  const both = (x, y) => Float32Array.from([...x, ...y]);
  return {
    ...mesh, positions: both(mesh.positions, flipX(mesh.positions, 3)), normals: both(mesh.normals, flipX(mesh.normals, 3)), uv: both(mesh.uv, mesh.uv),
    tangents: both(mesh.tangents, Array.from(mesh.tangents, (v, i) => (i % 4 === 0 || i % 4 === 3 ? -v : v))),
    indices: Uint32Array.from([...mesh.indices, ...Array.from(mesh.indices, (_, i) => n + mesh.indices[i - (i % 3) + [0, 2, 1][i % 3]])]),
    weights: [...mesh.weights, ...mesh.weights.map((own) => own.map(([bone, v]) => [other(bone), v]))],
  };
}

/** The four strongest bones, adding up to one. */
export function share(all) {
  const top = Object.entries(all).filter((e) => e[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, e) => s + e[1], 0);
  return top.map(([bone, v]) => [bone, v / sum]);
}
