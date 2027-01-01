// The things of daily life: basket, bread, apples, satchel, lute, book, sceptre, tongs, herbs, flask.
import { skin, add, unit, cross } from "./kit.js";
import { block, disc } from "./wear.js";
import { loft, rod, held, sub } from "./medieval-kit.js";

/** A small round thing: an apple, an orb, a fruit. */
export const ball = (at, r, colour, bone, n = 6) => loft([[-r, r * 0.45, r * 0.45], [-r * 0.45, r * 0.95, r * 0.95], [r * 0.4, r, r], [r, r * 0.4, r * 0.4]], bone, { at, colour, n });
/** A woven basket with a hoop handle, full of bread, apples and a cloth. `at`: the middle of its mouth. */
export function basket(g, { weave, rim, bread, fruit, cloth }, at = [g.at[0], g.at[1] - 0.2, g.at[2]]) {
  const [x, y, z] = at, b = g.bone, p = (dx, dy, dz) => [x + dx, y + dy, z + dz];
  const list = [loft([[-0.17, 0.095, 0.11], [-0.1, 0.12, 0.14], [-0.035, 0.132, 0.155], [0.0, 0.137, 0.16]], b, { at, colour: (r) => (r === 1 ? rim : weave), n: 10, fold: 0.02 }),
    loft([[-0.012, 0.148, 0.172], [0.026, 0.15, 0.175], [0.028, 0.128, 0.153]], b, { at, colour: rim, n: 10, bottom: false }),
    rod(Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI; return [p(0, 0.01 + Math.sin(a) * 0.2, Math.cos(a) * 0.155), 0.014]; }), b, rim)];
  // Bread: two loaves; apples; a cloth over the edge.
  for (const [dx, dz, turn] of [[-0.05, 0.06, 0.5], [0.055, 0.02, -0.3]]) { const d = [Math.sin(turn) * 0.09, 0.02, Math.cos(turn) * 0.09], c = p(dx, 0.03, dz); list.push(rod([[sub(c, d), 0.018], [add(c, d, -0.6), 0.043], [add(c, d, 0.6), 0.045], [add(c, d, 1.05), 0.016]], b, bread, { flat: 0.8 })); }
  for (const [dx, dy, dz] of [[0.045, 0.035, -0.075], [-0.04, 0.03, -0.065], [0.004, 0.07, -0.03]]) list.push(ball(p(dx, dy, dz), 0.04, fruit, b));
  list.push(skin([[p(-0.09, 0.03, -0.1), p(-0.01, 0.05, -0.125), p(0.08, 0.03, -0.11)], [p(-0.11, 0.028, -0.16), p(-0.015, 0.035, -0.185), p(0.09, 0.028, -0.165)], [p(-0.1, -0.075, -0.172), p(-0.02, -0.12, -0.19), p(0.07, -0.06, -0.176)]], b, { closed: false, colour: cloth }));
  list[list.length - 1] = { ...list[list.length - 1], open: true };
  return held(g, list);
}
/** A satchel at a place: a soft box with a flap, a buckle; `rolls`: scrolls that stick out. */
export function satchel(at, { leather, flap, stud, roll = null, angle = 1.2, size = 1, bone = "hips" }) {
  const z = [Math.sin(angle), 0, Math.cos(angle)], x = [Math.cos(angle), 0, -Math.sin(angle)], s = size, up = (p, y, o = 0) => add(add(p, [0, 1, 0], y * s), z, o * s);
  const list = [block(at, [0.13 * s, 0.11 * s, 0.062 * s], leather, bone, { x, z, cut: 0.14 }), block(up(at, 0.055, 0.012), [0.138 * s, 0.062 * s, 0.064 * s], flap, bone, { x, z, cut: 0.1 }), block(up(at, 0.01, 0.076), [0.022 * s, 0.042 * s, 0.008], stud, bone, { x, z, cut: 0.2 })];
  if (roll) for (const [dx, dz, h] of [[-0.06, -0.01, 0.2], [0.02, 0.012, 0.24], [0.075, -0.018, 0.19]]) { const p = add(add(at, x, dx * s), z, dz * s); list.push(rod([[up(p, 0.06), 0.022], [up(add(p, x, dx * 0.3), h), 0.022]], bone, roll), disc(up(add(p, x, dx * 0.3), h), [0, 1, 0], [[0.024, -0.03], [0.025, -0.012]], stud, bone, { n: 6, up: [0, 0, 1] })); }
  return list;
}
/** A book with clasps, held flat against the body. */
export function book(at, { cover, page, clasp, bone = "chest", x = [1, 0, 0], y = [0, 1, 0] }) {
  const z = unit(cross(x, y)), how = { x, y, z };
  return [block(at, [0.078, 0.105, 0.022], page, bone, how), ...[1, -1].map((s) => block(add(at, z, s * 0.028), [0.09, 0.118, 0.008], cover, bone, { ...how, cut: 0.05 })), block(add(at, x, -0.086), [0.012, 0.118, 0.036], cover, bone, how), block(add(at, z, 0.04), [0.02, 0.03, 0.006], clasp, bone, { ...how, cut: 0.4 })];
}
/** A round-bellied lute across the body: `at` the middle of its belly, `way` towards the neck's end. */
export function lute(at, way, { wood, face, dark, cord, bone = "chest", out = [0, 0, 1] }) {
  const u = unit(way), n = unit(sub(out, u.map((v) => v * (out[0] * u[0] + out[1] * u[1] + out[2] * u[2])))), s = cross(n, u), P = (l, e, t) => add(add(add(at, u, l), s, e), n, t);
  const OUT = [[-0.17, 0.02], [-0.15, 0.1], [-0.08, 0.15], [0.01, 0.145], [0.09, 0.1], [0.16, 0.045], [0.2, 0.025]];
  const edge = [...OUT, ...[...OUT].reverse().map(([l, w]) => [l, -w])], ring = (k, t) => edge.map(([l, w]) => P(l * k - 0.01 * (1 - k), w * k, t));
  return [skin([ring(0.5, -0.085), ring(0.9, -0.05), ring(1, 0.0), ring(0.96, 0.018), ring(0.9, 0.02)], bone, { colour: (r) => (r === 2 ? dark : r === 3 ? face : wood), top: true }), skin([ring(0.9, 0.02), ring(0.02, 0.022)], bone, { colour: face }),
    disc(P(0.035, 0, 0.022), n, [[0.038, -0.004], [0.04, 0.006], [0.03, 0.007]], dark, bone, { n: 8, up: u }),
    block(P(-0.09, 0, 0.034), [0.05, 0.01, 0.01], dark, bone, { x: s, y: u, z: n }), block(P(0.32, 0, 0.012), [0.024, 0.15, 0.016], wood, bone, { x: s, y: u, z: n }), block(P(0.32, 0, 0.03), [0.02, 0.145, 0.004], dark, bone, { x: s, y: u, z: n }),
    block(P(0.51, 0, -0.012), [0.028, 0.062, 0.016], dark, bone, { x: s, y: unit(add(u, n, -1.1)), z: unit(add(n, u, 1.1)), cut: 0.3 }), ...[-0.01, 0, 0.01].map((e) => rod([[P(-0.09, e, 0.05), 0.0022], [P(0.47, e, 0.036), 0.0022]], bone, cord, { n: 3 })),
    ...[0.49, 0.53].flatMap((l) => [1, -1].map((k) => rod([[P(l, 0, -0.01), 0.006], [P(l + 0.01, k * 0.055, -0.02), 0.009]], bone, cord, { n: 4 })))];
}
/** A sceptre held upright. */
export function sceptre(g, { metal, gem, long = 0.62 }) {
  const at = (l) => add(g.at, [0, l, l * 0.06]), p = (r, l, n = 8) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return add(at(l), [Math.cos(a) * r, 0, Math.sin(a) * r]); });
  const top = long - 0.2;
  return held(g, [rod([[at(-0.2), 0.014], [at(top), 0.018]], g.bone, metal), ball(at(-0.22), 0.028, metal, g.bone), skin([p(0.02, top), p(0.05, top + 0.035), p(0.032, top + 0.055)], g.bone, { colour: metal, top: true, bottom: true }), ball(at(top + 0.1), 0.052, gem, g.bone, 8), skin([p(0.014, top + 0.14, 4), p(0.02, top + 0.19, 4), p(0.002, top + 0.23, 4)], g.bone, { colour: metal, top: true, bottom: true })]);
}
/** A smith's tongs that hang at the hip. */
export function tongs([x, y, z], colour, bone = "hips") {
  return [...[1, -1].map((s) => rod([[[x + s * 0.035, y - 0.3, z + 0.01], 0.011], [[x + s * 0.012, y - 0.2, z + 0.012], 0.012], [[x - s * 0.018, y - 0.1, z + 0.008], 0.011], [[x - s * 0.016, y, z], 0.01]], bone, colour, { n: 4 })), disc([x, y - 0.185, z + 0.016], [0, 0, 1], [[0.018, -0.008], [0.016, 0.01]], colour, bone, { n: 5 })];
}
/** A bunch of herbs hung head down, or held: stems tied, leaves and flowers. */
export function herbs(at, { leaf, tie, bloom, bone = "hips", down = 1, size = 1 }) {
  const s = size, P = (x, y, z) => add(at, [x * s, -y * down * s, z * s]), list = [rod([[P(0, -0.05, 0), 0.016 * s], [P(0, 0.03, 0), 0.02 * s]], bone, tie)];
  [[-0.06, 0.17, 0.01], [-0.02, 0.21, -0.02], [0.03, 0.19, 0.03], [0.065, 0.15, -0.01], [0.0, 0.15, 0.045]].forEach(([x, y, z], i) => list.push(rod([[P(x * 0.2, 0.02, z * 0.2), 0.008 * s], [P(x * 0.8, y * 0.65, z * 0.8), 0.028 * s], [P(x, y, z), 0.004]], bone, leaf, { n: 4, flat: 0.45 }), ...(bloom && i % 2 ? [ball(P(x, y, z), 0.018 * s, bloom, bone, 5)] : [])));
  return list;
}
/** A stoppered flask on a strap or belt. */
export function flask([x, y, z], { glass, cork, band, bone = "hips", size = 1 }) {
  const s = size, at = [x, y, z];
  return [loft([[-0.06 * s, 0.028 * s, 0.026 * s], [-0.02 * s, 0.045 * s, 0.04 * s], [0.02 * s, 0.038 * s, 0.034 * s], [0.045 * s, 0.015 * s, 0.015 * s], [0.07 * s, 0.015 * s, 0.015 * s]], bone, { at, colour: glass, n: 8 }), loft([[0.065 * s, 0.018 * s, 0.018 * s], [0.095 * s, 0.016 * s, 0.016 * s]], bone, { at, colour: cork, n: 6 }), loft([[0.038 * s, 0.022 * s, 0.022 * s], [0.052 * s, 0.022 * s, 0.022 * s]], bone, { at, colour: band, n: 8 })];
}
