// The low-poly look: people cut in clean flat planes. This file has the few tools the drawn tables need.
// A piece is { points: [[x, y, z]], faces: [{ v: [point, ...], c: "colour name" }], bones: [[[bone, share], ...] for each point] }.
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Rows of drawn points become quads between them. `closed`: a row goes all the way round. colour(row, column) names each face's colour, null leaves it out. */
export function skin(rows, bones, { closed = true, colour = "skin", top = false, bottom = false, flip = false } = {}) {
  const wide = rows[0].length, name = typeof colour === "function" ? colour : () => colour, points = rows.flat(), faces = [], at = (r, c) => r * wide + (c % wide);
  const put = (v, c) => { if (c) faces.push({ v: flip ? [...v].reverse() : v, c }); };
  for (let r = 0; r + 1 < rows.length; r += 1) for (let c = 0; c < wide - (closed ? 0 : 1); c += 1) put([at(r, c), at(r + 1, c), at(r + 1, c + 1), at(r, c + 1)], name(r, c));
  const cap = (r, turned) => { const list = Array.from({ length: wide }, (_, c) => at(r, c)); put(turned ? list.reverse() : list, name(r, -1)); };
  if (top) cap(0, false);
  if (bottom) cap(rows.length - 1, true);
  return { points, faces, bones: points.map((p, i) => (typeof bones === "function" ? bones(p, Math.floor(i / wide), i % wide) : [[bones, 1]])) };
}

const other = (bone) => bone.replace(/_l$/, "_#").replace(/_r$/, "_l").replace(/_#$/, "_r");
/** The same piece on the right side. */
export const mirrored = (piece) => ({ ...piece, points: piece.points.map(([x, y, z]) => [-x, y, z]), faces: piece.faces.map((f) => ({ ...f, v: [...f.v].reverse() })), bones: piece.bones.map((own) => own.map(([b, s]) => [other(b), s])) });
export const pair = (piece) => [piece, mirrored(piece)];

/** Half rows drawn from the front's middle to the back's middle (x >= 0) closed to whole rings. */
export const whole = (rows) => rows.map((half) => { const last = half.length - 1; return [...half, ...half.slice(1, last).reverse().map(([x, y, z]) => [-x, y, z])]; });

/** A place along a chain of joints: [t] 0 the first joint, 1 the second; its own directions: along, out (to the side), fore (to the front). */
export function along(joints, t, forward = [0, 0, 1]) {
  const i = Math.min(joints.length - 2, Math.max(0, Math.floor(t))), a = joints[i], b = joints[i + 1], d = unit(sub(b, a)), out = unit(cross(d, forward)), fore = unit(cross(out, d));
  return { p: mix(a, b, t - i), d, out: out[0] < 0 ? out.map((v) => -v) : out, fore };
}
/** Rings round a limb: rows of [t, eight radii], beginning at the front and going round by the outside. */
export function limb(joints, rows, shift = () => [0, 0]) {
  return rows.map(([t, r]) => { const { p, out, fore } = along(joints, t), [so, sf] = shift(t); return r.map((k, i) => { const a = (i / r.length) * Math.PI * 2; return add(add(p, out, Math.sin(a) * k + so), fore, Math.cos(a) * k + sf); }); });
}
/** Shares of two or three bones along a limb, soft round the joints. */
export const share = (list) => (t) => { let i = 0; while (i < list.length - 1 && t > list[i + 1][0]) i += 1; const next = list[i + 1]; if (!next) return [[list[i][1], 1]]; const k = Math.min(1, Math.max(0, (t - next[0] + next[2]) / next[2])); return k <= 0 ? [[list[i][1], 1]] : k >= 1 ? [[next[1], 1]] : [[list[i][1], 1 - k], [next[1], k]]; };
/** A sheet with thickness: the drawn outside and the same net of points further in, closed all round at the edges. */
export function slab(outside, inside, bones, { colour = "cloth", lining = colour } = {}) {
  const high = outside.length, wide = outside[0].length, half = high * wide, at = (r, c, k = 0) => k * half + r * wide + c, name = (r, c) => (typeof colour === "function" ? colour(r, c) : colour), faces = [], points = [...outside.flat(), ...inside.flat()];
  for (let r = 0; r + 1 < high; r += 1) for (let c = 0; c + 1 < wide; c += 1) faces.push({ v: [at(r, c), at(r + 1, c), at(r + 1, c + 1), at(r, c + 1)], c: name(r, c) }, { v: [at(r, c + 1, 1), at(r + 1, c + 1, 1), at(r + 1, c, 1), at(r, c, 1)], c: lining });
  for (let c = 0; c + 1 < wide; c += 1) faces.push({ v: [at(0, c), at(0, c + 1), at(0, c + 1, 1), at(0, c, 1)], c: name(0, c) }, { v: [at(high - 1, c + 1), at(high - 1, c), at(high - 1, c, 1), at(high - 1, c + 1, 1)], c: name(high - 2, c) });
  for (let r = 0; r + 1 < high; r += 1) faces.push({ v: [at(r + 1, 0), at(r, 0), at(r, 0, 1), at(r + 1, 0, 1)], c: name(r, 0) }, { v: [at(r, wide - 1), at(r + 1, wide - 1), at(r + 1, wide - 1, 1), at(r, wide - 1, 1)], c: name(r, wide - 2) });
  return { points, faces, bones: points.map((p) => (typeof bones === "function" ? bones(p) : [[bones, 1]])) };
}
