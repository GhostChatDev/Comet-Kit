// Weapons and staves. Each is drawn upright or leaning where the hand holds it in the standing pose.
import { skin, add, unit, cross, along } from "./kit.js";
import { block, disc } from "./wear.js";
import { rod, held, sub } from "./medieval-kit.js";

const frame = (way, flat) => { const z = unit(way), x = unit(cross(flat, z)); return { x, y: cross(z, x), z }; };
/** A sword along `way` from the grip point of g. */
export function sword(g, { way, flat = [1, 0, 0], long = 0.82, wide = 0.042, cross: arm = 0.11, blade, metal, hilt }) {
  const f = frame(way, flat), at = (l, e = 0, t = 0) => add(add(add(g.at, f.z, l), f.x, e), f.y, t), cut = (l, w, t) => [at(l, w), at(l, w * 0.3, t), at(l, -w * 0.3, t), at(l, -w), at(l, -w * 0.3, -t), at(l, w * 0.3, -t)];
  return held(g, [
    rod([[at(-0.09), 0.018], [at(0.085), 0.019]], g.bone, hilt), disc(at(-0.11), f.z, [[0.02, -0.02], [0.038, 0], [0.02, 0.022]], metal, g.bone, { n: 6, up: f.y }),
    block(at(0.1), [arm, 0.02, 0.02], metal, g.bone, { ...f, cut: 0.35 }),
    skin([cut(0.12, wide, 0.012), cut(0.12 + long * 0.55, wide * 0.95, 0.01), cut(0.12 + long * 0.86, wide * 0.78, 0.008), cut(0.12 + long, 0.003, 0.001)], g.bone, { colour: blade, top: true, bottom: true }),
  ]);
}
/** A dagger: a short broad blade. */
export const dagger = (g, how) => sword(g, { long: 0.3, wide: 0.03, cross: 0.052, ...how });
/** A shaft that stands through the hand from `low` to `high` (heights in the standing pose), leaning a little. */
export function shaftOf(g, { low = 0.04, high = 1.8, lean = [0.02, 0.03] }) {
  return (y) => [g.at[0] + (lean[0] * (y - g.at[1])), y, g.at[2] + lean[1] * (y - g.at[1])];
}
export function spear(g, { wood, metal, tie, high = 2.02 }) {
  const p = shaftOf(g, { lean: [-0.03, 0.04] }), head = (y, w, t) => { const c = p(y); return [add(c, [w, 0, 0]), add(c, [0, 0, t]), add(c, [-w, 0, 0]), add(c, [0, 0, -t])]; };
  return held(g, [rod([[p(0.075), 0.018], [p(high - 0.26), 0.018]], g.bone, wood), rod([[p(high - 0.3), 0.028], [p(high - 0.2), 0.022]], g.bone, metal),
    skin([head(high - 0.22, 0.02, 0.018), head(high - 0.13, 0.062, 0.016), head(high + 0.06, 0.003, 0.002)], g.bone, { colour: metal, top: true, bottom: true }),
    ...[[0.05, -0.02], [-0.045, 0.02]].map(([dx, dz]) => rod([[add(p(high - 0.3), [dx * 0.4, 0, dz * 0.4]), 0.02], [add(p(high - 0.4), [dx, 0, dz]), 0.026], [add(p(high - 0.52), [dx * 1.3, 0, dz]), 0.004]], g.bone, tie, { flat: 0.4 }))]);
}
/** A hay fork with three tines. */
export function fork(g, { wood, metal }) {
  const p = shaftOf(g, { low: 0.03, lean: [0.02, 0.05] }), top = 1.56, c = p(top);
  return held(g, [rod([[p(0.075), 0.019], [p(top), 0.021]], g.bone, wood), rod([[add(c, [-0.12, 0.02, 0]), 0.017], [add(c, [0.12, 0.02, 0]), 0.017]], g.bone, metal),
    ...[-0.11, 0, 0.11].map((x) => rod([[add(c, [x, 0.02, 0]), 0.015], [add(c, [x * 1.04, 0.16, 0.012]), 0.013], [add(c, [x * 1.06, 0.34, 0.035]), 0.003]], g.bone, metal))]);
}
/** A wizard's staff: gnarled, its head curled round a crystal. */
export function staff(g, { wood, crystal, band }) {
  const p = shaftOf(g, { lean: [-0.02, 0.03] }), top = p(1.72), at = (x, y, z) => add(top, [x, y, z]);
  const gem = (r, y) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return at(Math.cos(a) * r, y, Math.sin(a) * r); });
  return held(g, [rod([[p(0.07), 0.016], [p(0.5), 0.022], [add(p(0.95), [0.012, 0, 0]), 0.02], [p(1.35), 0.026], [add(p(1.56), [-0.016, 0, 0]), 0.025], [p(1.72), 0.034]], g.bone, wood),
    ...[1, -1].map((s) => rod([[at(s * 0.01, -0.02, 0), 0.026], [at(s * 0.09, 0.07, 0), 0.022], [at(s * 0.1, 0.17, 0), 0.017], [at(s * 0.05, 0.25, 0), 0.006]], g.bone, wood)),
    skin([gem(0.004, 0.02), gem(0.052, 0.11), gem(0.034, 0.18), gem(0.003, 0.25)], g.bone, { colour: crystal, top: true, bottom: true }),
    rod([[p(1.63), 0.033], [p(1.68), 0.033]], g.bone, band), rod([[p(1.06), 0.026], [p(1.1), 0.026]], g.bone, band)]);
}
/** A smith's hammer, held by its handle, the head low. */
export function hammer(g, { wood, metal, band }) {
  const at = (l, x = 0, z = 0) => add(g.at, [x, -l, l * 0.32 + z]), way = unit([0, -1, 0.32]), f = frame(way, [1, 0, 0]);
  return held(g, [rod([[at(-0.09), 0.021], [at(0.4), 0.022]], g.bone, wood), rod([[at(-0.105), 0.028], [at(-0.08), 0.028]], g.bone, band),
    block(at(0.43), [0.06, 0.13, 0.058], metal, g.bone, { ...f, y: [0, 0.3, 0.954], z: way, x: [1, 0, 0], cut: 0.1 }), block(at(0.43, 0, 0), [0.066, 0.035, 0.064], band, g.bone, { x: [1, 0, 0], y: [0, 0.3, 0.954], z: way })]);
}
/** A heater shield on the left forearm: a field with a rim and a device of a tower. */
export function heater(F, { field, rim, device, back, size = 1 }) {
  const J = F.joints, f = along([J.elbow, J.wrist], 0.7), out = unit(add(f.out, f.fore, 0.75)), up = unit(sub(J.elbow, J.wrist)), side = unit(cross(up, out)), upright = cross(out, side), c = add(add(f.p, out, 0.085), f.fore, 0.04), bone = "forearm_l";
  const P = (x, y, z) => add(add(add(c, side, x * size), upright, y * size), out, z);
  const EDGE = [[-0.2, 0.25], [0, 0.265], [0.2, 0.25], [0.2, 0.05], [0.16, -0.14], [0.09, -0.28], [0, -0.37], [-0.09, -0.28], [-0.16, -0.14], [-0.2, 0.05]];
  const n = EDGE.length, ring = (k, z) => EDGE.map(([x, y]) => P(x * k, y * k + (1 - k) * -0.02, z - Math.abs(x * k) * 0.22 + 0.03));
  const shell = (rows, colour) => skin(rows, bone, { colour, top: true, bottom: true });
  const list = [shell([ring(1, -0.012), ring(1.02, 0.012), ring(0.88, 0.022), ring(0.86, 0.008)], (r) => (r === 2 ? field : rim)), skin([ring(0.99, -0.014), ring(1.02, -0.012)], bone, { colour: back, top: true })];
  list.push(shell([ring(0.87, 0.006), ring(0.5, 0.022), ring(0.02, 0.028)], field));
  // The tower: a body, three teeth, a door.
  const plate = (x, y, w, h, z, colour) => block(P(x, y, z), [w * size, h * size, 0.008], colour, bone, { x: side, y: upright, z: out });
  list.push(plate(0, -0.05, 0.07, 0.085, 0.062, device), plate(0, 0.04, 0.095, 0.022, 0.066, device), ...[-0.072, 0, 0.072].map((x) => plate(x, 0.082, 0.024, 0.026, 0.062, device)), plate(0, -0.1, 0.024, 0.036, 0.07, field), plate(0, -0.143, 0.11, 0.014, 0.062, device));
  return list;
}
/** A round shield with a boss, slung on the back. */
export function backShield({ face, rim, boss, size = 0.27, at = [0.02, 1.2, -0.215] }) {
  return [disc(at, [0, 0, -1], [[size * 0.96, -0.02], [size, 0.012], [size * 0.86, 0.03], [size * 0.3, 0.052]], (r) => (r === 2 ? face : rim), "chest", { n: 12 }), disc(at, [0, 0, -1], [[size * 0.3, 0.05], [size * 0.26, 0.08], [size * 0.1, 0.098]], boss, "chest", { n: 8 })];
}
/** A longbow held upright in the hand, its string towards the body. */
export function longbow(g, { wood, grip: hand, cord, tip }) {
  const at = (y, z) => add(g.at, [y * 0.1, y, z]), LIMB = [[0, 0.012, 0.02], [0.14, 0.008, 0.022], [0.42, -0.05, 0.017], [0.66, -0.14, 0.012], [0.79, -0.165, 0.008], [0.86, -0.14, 0.006]];
  return held(g, [...[1, -1].map((s) => rod(LIMB.map(([y, z, r]) => [at(y * s, z), r]), g.bone, wood, { flat: 0.7 })), rod([[at(-0.09, 0.012), 0.025], [at(0.09, 0.012), 0.025]], g.bone, hand),
    rod([[at(-0.79, -0.168), 0.0045], [at(0.79, -0.168), 0.0045]], g.bone, cord, { n: 3 }), ...[1, -1].map((s) => rod([[at(0.77 * s, -0.163), 0.013], [at(0.82 * s, -0.163), 0.011]], g.bone, tip))]);
}
/** A quiver on the back with arrows. */
export function quiver({ from = [0.06, 0.98, -0.21], to = [-0.17, 1.46, -0.21], body, band, shaft, feather }) {
  const d = unit(sub(to, from)), a = unit(cross(d, [0, 0, 1])), at = (t, x = 0, z = 0) => add(add(add(from, sub(to, from), t), a, x), [0, 0, 1], z), bone = "chest", out = [];
  out.push(rod([[at(0), 0.045], [at(0.12), 0.055], [at(1), 0.068]], bone, body, { flat: 0.75 }), rod([[at(0.1), 0.06], [at(0.19), 0.063]], bone, band, { flat: 0.78 }), rod([[at(0.86), 0.072], [at(1.02), 0.077]], bone, band, { flat: 0.78 }));
  for (const [x, z, high] of [[-0.03, 0.012, 1.34], [0.002, -0.018, 1.42], [0.03, 0.014, 1.3], [0.034, -0.016, 1.38]]) out.push(rod([[at(0.95, x, z), 0.005], [at(high, x * 1.4, z), 0.005]], bone, shaft, { n: 3 }), rod([[at(high - 0.24, x * 1.3, z), 0.006], [at(high - 0.17, x * 1.35, z), 0.03], [at(high - 0.04, x * 1.4, z), 0.032], [at(high, x * 1.4, z), 0.006]], bone, feather, { n: 4, flat: 0.2 }));
  return out;
}
