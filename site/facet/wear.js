// Clothes for the low-poly people, from few drawn numbers: rings round the body or a limb, strips that hang, belts and knots.
import { skin, limb, whole, pair, share, mix, add, unit, sub, cross } from "./kit.js";
import { ARM, LEG, TORSO, trunk } from "./hero-body.js";

/** Rows of a table read at other places, so that a stripe can begin where it should. */
export const rowsAt = (rows, places) => places.map((t) => { let i = 0; while (i < rows.length - 2 && rows[i + 1][0] < t) i += 1; const [a, b] = [rows[i], rows[i + 1]], k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))); return [t, a[1].map((v, n) => v + (b[1][n] - v) * k)]; });
export const legShare = share([[-9, "hips"], [0.16, "thigh_l", 0.26], [1.1, "shin_l", 0.22], [2.02, "foot_l", 0.1]]);
export const armShare = share([[-9, "chest"], [0.02, "upperarm_l", 0.2], [1.1, "forearm_l", 0.24]]);

/** Cloth round both arms or both legs: rows of [t, how far off the limb, or eight distances]. */
export function sleeves(J, which, rows, colour, how = {}) {
  const leg = which === "leg", base = leg ? LEG : ARM, joints = leg ? [J.hip, J.knee, J.ankle] : [J.shoulder, J.elbow, J.wrist], table = rows.map(([t, off]) => [t, rowsAt(base, [t])[0][1].map((v, i) => v + (Array.isArray(off) ? off[i] : off))]);
  const drop = (t) => [0, leg && t > 1 ? -0.012 * Math.sin(Math.min(1, t - 1) * Math.PI) : 0], own = leg ? legShare : armShare;
  return pair(skin(limb(joints, table, drop), (_, r) => own(table[r][0]), { colour, ...how }));
}

/** The torso's outline at a height, `off` further out: a ring of 14 points. */
export function around(y, off = 0, table = TORSO) {
  const half = Array.from({ length: 8 }, (_, c) => { let r = 0; while (r < table.length - 2 && table[r + 1][c][1] > y) r += 1; const a = table[r][c], b = table[r + 1][c], k = Math.min(1, Math.max(0, (a[1] - y) / (a[1] - b[1] || 1))), p = mix(a, b, k), l = Math.hypot(p[0], p[2]) || 1; return [p[0] + (c && c < 7 ? (p[0] / l) * off : 0), y, p[2] + (p[2] / l) * off]; });
  return whole([half])[0];
}
/** Cloth round the trunk: rows of [height, how far off, how it rises to the left]. */
export function band(rows, Y, colour, how = {}) {
  const list = rows.map(([y, off, lean = 0]) => around(y, off, how.table).map(([x, h, z]) => [x, h + lean * x * 5, z]));
  return skin(list, (p) => trunk(p[1], Y), { colour, ...how });
}

/** A strip of cloth that hangs: its middle line [x, y, z, half width], thin, cut to a point or straight. `look`: which way it faces. */
export function strip(line, colour, bones, { look = [0, 0, 1], thick = 0.008, point = 0 } = {}) {
  const rows = line.map(([x, y, z, w], i) => {
    const next = line[Math.min(line.length - 1, i + 1)], last = line[Math.max(0, i - 1)], d = unit(sub(next.slice(0, 3), last.slice(0, 3))), side = unit(cross(d, look)), out = unit(cross(side, d)), p = [x, y, z], end = i === line.length - 1 ? point : 0, mid = add(p, d, end), fold = thick * 0.9;
    return [add(p, side, w), add(mid, out, fold), add(p, side, -w), add(mid, out, fold - thick)];
  });
  return skin(rows, bones, { colour, top: true, bottom: true, flip: true });
}
export const hangs = (Y, J) => (p) => { const down = Math.min(1, Math.max(0, (Y.hips - p[1]) / 0.34)), left = Math.min(1, Math.max(0, p[0] / 0.12 + 0.5)); return down < 0.05 ? [["hips", 1]] : [["hips", 1 - 0.72 * down], ["thigh_l", 0.72 * down * left], ["thigh_r", 0.72 * down * (1 - left)]].filter(([, v]) => v > 0.01); };

/** A block turned as wanted: middle, half sizes, its own three directions. */
export function block(at, [a, b, c], colour, bone, { x = [1, 0, 0], y = [0, 1, 0], z = [0, 0, 1], cut = 0 } = {}) {
  const p = (i, j, k) => add(add(add(at, x, a * i), y, b * j), z, c * k), f = 1 - cut;
  return { points: [p(-1, -1, -1), p(1, -1, -1), p(1, 1, -1), p(-1, 1, -1), p(-f, -f, 1), p(f, -f, 1), p(f, f, 1), p(-f, f, 1)], faces: [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [3, 0, 4, 7]].map((v) => ({ v, c: colour })), bones: Array(8).fill([[bone, 1]]) };
}

/** Cloth round a limb of any thickness: like sleeves(), on a drawn table that is `size` times as thick. */
export function wraps(J, which, rows, colour, { size = 1, ...how } = {}) {
  const leg = which === "leg", joints = leg ? [J.hip, J.knee, J.ankle] : [J.shoulder, J.elbow, J.wrist], own = leg ? legShare : armShare;
  const table = rows.map(([t, off]) => [t, rowsAt(leg ? LEG : ARM, [t])[0][1].map((v, i) => v * size + (Array.isArray(off) ? off[i % off.length] : off))]);
  return pair(skin(limb(joints, table, (t) => [0, leg && t > 1 ? -0.012 * Math.sin(Math.min(1, t - 1) * Math.PI) : 0]), (_, r) => own(table[r][0]), { colour, ...how }));
}
/** A place on the trunk: u goes round it, 0 the middle of the front, 7 the middle of the back, minus is his right. */
export function onTrunk(u, y, off, table = TORSO) { const ring = around(y, off, table), n = ((u % 14) + 14) % 14, i = Math.floor(n); return mix(ring[i], ring[(i + 1) % 14], n - i); }
/** A strap laid on the trunk along places [u, height], with its own thickness. */
export function strap(path, Y, colour, { wide = 0.025, off = 0.012, thick = 0.012, table = TORSO, steps = 9 } = {}) {
  const line = Array.from({ length: steps + 1 }, (_, i) => { const t = (i / steps) * (path.length - 1), k = Math.min(path.length - 2, Math.floor(t)), [u, y] = mix(path[k], path[k + 1], t - k); const c = onTrunk(u, y, 0, table), out = unit(cross(sub(onTrunk(u + 0.3, y, 0, table), onTrunk(u - 0.3, y, 0, table)), sub(onTrunk(u, y + 0.03, 0, table), onTrunk(u, y - 0.03, 0, table)))); return { p: add(c, out, off), out }; });
  const rows = line.map(({ p, out }, i) => { const d = unit(sub(line[Math.min(steps, i + 1)].p, line[Math.max(0, i - 1)].p)), side = unit(cross(d, out)); return [add(add(p, side, wide), out, 0), add(add(p, side, wide * 0.8), out, thick), add(add(p, side, -wide * 0.8), out, thick), add(add(p, side, -wide), out, 0)]; });
  return skin(rows, (p) => trunk(p[1], Y), { colour, top: true, bottom: true });
}
/** A round plate with n corners: rings of [radius, how far out] along its own direction; colour(ring). */
export function disc(at, out, rings, colour, bone, { n = 8, up = [0, 1, 0], back = true } = {}) {
  const z = unit(out), x = unit(cross(up, z)), y = cross(z, x), rows = rings.map(([r, h]) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2; return add(add(add(at, z, h), x, Math.cos(a) * r), y, Math.sin(a) * r); }));
  return skin(rows, bone, { colour, top: back, bottom: true });
}
/** A big spike of fur: places [point, half width, thickness] with a ridge on top; it ends in a point. */
export function spike(line, out, colour, bones) {
  const points = [], faces = [], last = line.length - 1;
  line.forEach(([p, w, t], i) => { if (i === last) { points.push(p); return; } const d = unit(sub(line[i + 1][0], line[Math.max(0, i - 1)][0])), side = unit(cross(d, out)), up = unit(cross(side, d)); points.push(add(p, side, w), add(p, up, t), add(p, side, -w), add(p, up, -t * 0.5)); });
  for (let i = 0; i < last; i += 1) for (let k = 0; k < 4; k += 1) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); faces.push({ v: i === last - 1 ? [a, b, last * 4] : [a, b, b + 4, a + 4], c: colour }); }
  return { points, faces, bones: points.map((p) => (typeof bones === "function" ? bones(p) : [[bones, 1]])) };
}
