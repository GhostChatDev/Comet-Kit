// Bakes a cloth piece: colour, normal and roughness with metal. Height is painted first, then the
// slope of that height becomes the normal, so folds, seams and stitches all catch the light.
import { texels, blend, frame } from "./form/skin-bake.js";
import { fillRound } from "./form/raster.js";
import { meshFor } from "./skin.mjs";
import { foldsOf } from "./cloth.mjs";

const { max, min, hypot, sqrt, abs, round } = Math;
const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
const byte = (v) => max(0, min(255, round(v)));

/** The piece as it lies on the base body, with its own smooth normals. */
export function clothMesh(net, piece) {
  const mesh = meshFor(net, piece), P = mesh.positions, sum = new Map();
  for (let t = 0; t < piece.painted; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => piece.tris[t + k]), e = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]), f = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (const i of [a, b, c]) { const v = piece.ids[i]; if (!sum.has(v)) sum.set(v, [0, 0, 0]); n.forEach((x, k) => { sum.get(v)[k] += x; }); }
  }
  piece.ids.forEach((v, i) => { if (sum.has(v)) mesh.normals.set(unit(sum.get(v)), i * 3); });
  return mesh;
}

export function bakeCloth(net, piece, paint, loose, size) {
  const mesh = clothMesh(net, piece), skin = Float64Array.from(piece.ids.flatMap((v) => [0, 1, 2].map((k) => net.positions[v * 3 + k])));
  const calm = Float64Array.from(piece.ids.flatMap((v) => [0, 1, 2].map((k) => net.calm[v * 3 + k]))), folds = foldsOf(net.measure);
  const only = { ...mesh, indices: mesh.indices.subarray(0, piece.painted) };
  const n = size * size, high = new Float32Array(n), scale = new Float32Array(n), place = new Float32Array(n * 3), look = new Float32Array(n * 9), filled = new Uint8Array(n);
  const colour = new Uint8Array(n * 3), normal = new Uint8Array(n * 3), orm = new Uint8Array(n * 3);
  const row = Float64Array.from(piece.row), edge = Float64Array.from(piece.edge);
  texels(only, size, filled, (i, t, ids, w) => {
    const p = blend(skin, ids, w, 3), kind = piece.chart[t / 3], got = paint({ p, kind, row: blend(row, ids, w, 1)[0], edge: blend(edge, ids, w, 1)[0] });
    const [a, b, c] = ids, at = (v) => [0, 1, 2].map((k) => mesh.positions[v * 3 + k]), A = at(a), e = at(b).map((v, k) => v - A[k]), f = at(c).map((v, k) => v - A[k]);
    const real = hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]);
    const flat = abs((mesh.uv[b * 2] - mesh.uv[a * 2]) * (mesh.uv[c * 2 + 1] - mesh.uv[a * 2 + 1]) - (mesh.uv[c * 2] - mesh.uv[a * 2]) * (mesh.uv[b * 2 + 1] - mesh.uv[a * 2 + 1]));
    scale[i] = sqrt(real / (flat || 1e-9)) / size;
    high[i] = got.bump + folds(kind, p, loose);
    place.set(p, i * 3);
    const { n: own, t: T, b: B } = frame(mesh, ids, w), rest = unit(blend(calm, ids, w, 3)), dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    look.set([dot(rest, T), dot(rest, B), max(0.3, dot(rest, own))], i * 9);
    for (let k = 0; k < 3; k += 1) colour[i * 3 + k] = byte(got.colour[k]);
    orm.set([255, byte(got.rough * 255), byte(got.metal * 255)], i * 3);
  });
  const near = (i, j) => filled[j] && hypot(place[i * 3] - place[j * 3], place[i * 3 + 1] - place[j * 3 + 1], place[i * 3 + 2] - place[j * 3 + 2]) < 0.012;
  const slope = (i, d) => {
    const a = near(i, i - d) ? i - d : i, b = near(i, i + d) ? i + d : i;
    return a === b ? 0 : max(-1.1, min(1.1, (high[b] - high[a]) / (scale[i] * ((b - a) / d))));
  };
  for (let i = 0; i < n; i += 1) {
    if (!filled[i]) continue;
    // The picture's second row runs down, the way glTF's second tangent runs up.
    const out = unit([look[i * 9] - slope(i, 1), look[i * 9 + 1] - slope(i, size) * SIDE, look[i * 9 + 2]]);
    for (let k = 0; k < 3; k += 1) normal[i * 3 + k] = byte((out[k] + 1) * 127.5);
  }
  fillRound(colour, filled, size); fillRound(normal, filled, size, [128, 128, 255]); fillRound(orm, filled, size);
  const pic = (rgb) => ({ w: size, h: size, rgb });
  return { colour: pic(colour), normal: pic(normal), orm: pic(orm) };
}
// `frame` gives B as cross(n, t) * side, the direction in which v grows.
const SIDE = 1;

/** The repeating trim picture. */
export function bakeTrim(paint, size = 512) {
  const n = size * size, colour = new Uint8Array(n * 3), normal = new Uint8Array(n * 3), orm = new Uint8Array(n * 3), high = new Float32Array(n);
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const got = paint((x + 0.5) / size, (y + 0.5) / size), i = y * size + x;
    high[i] = got.h; colour.set(got.colour.map(byte), i * 3); orm.set([255, byte(got.rough * 255), byte(got.metal * 255)], i * 3);
  }
  const strip = size / 4;
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const r = floorTo(y, strip), at = (i, j) => high[min(r + strip - 1, max(r, j)) * size + ((i + size) % size)];
    const o = unit([(at(x - 1, y) - at(x + 1, y)) * 0.9, (at(x, y - 1) - at(x, y + 1)) * 0.9, 1]);
    normal.set(o.map((v) => byte((v + 1) * 127.5)), (y * size + x) * 3);
  }
  const pic = (rgb) => ({ w: size, h: size, rgb });
  return { colour: pic(colour), normal: pic(normal), orm: pic(orm) };
}
const floorTo = (v, n) => Math.floor(v / n) * n;
