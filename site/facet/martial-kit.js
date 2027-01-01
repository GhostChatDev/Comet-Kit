// What the martial artists share: knotted buttons, sashes, a crossed collar, wrapped hands, wide trousers, a fan, a long staff.
import { slab, add } from "./kit.js";
import { block, onTrunk, strip } from "./wear.js";
import { patch, hanging, inHand, holdArm, finish } from "./modern-base.js";
import { belly, legs, tube } from "./modern-wear.js";
import { front } from "./modern-tops.js";
import { robeBones } from "./medieval-wear.js";
import { blowOf } from "./person-make.js";
import { THINGS } from "./person-things.js";

/** Cloth buttons: a short cord across the opening with a knot in the middle. */
export function frogs(p, ys, colour, { off = 0.03, wide = 0.42, u = 0, knot = colour } = {}) {
  for (const y of ys) {
    patch(p, [[y + 0.006, u - wide, u + wide], [y - 0.006, u - wide, u + wide]], colour, { off, thick: 0.007 });
    const at = onTrunk(u, p.h(y), off + 0.009, p.table);
    p.put(block(at, [0.008, 0.01, 0.006], knot, y > 1.25 ? "chest" : "spine", { cut: 0.35 }));
  }
}
/** A wide cloth belt with a knot on one side and two ends that hang. */
export function sash(p, colour, edge, { top = 1.05, low = 0.945, off = 0.03, u = 0.7, long = 0.36 } = {}) {
  const mid = (top + low) / 2;
  belly(p, [[top, off - 0.016], [top, off], [mid, off + 0.006], [low, off + 0.002], [low, off - 0.014]], colour, { bottom: false });
  const at = onTrunk(u, p.h(mid), off + 0.014, p.table), s = Math.sign(u) || 1, hang = hanging(p);
  p.put(block(at, [0.028, 0.03, 0.018], colour, "hips", { cut: 0.3 }));
  for (const [dx, w, l, last] of [[0, 0.03, long, edge], [s * 0.05, 0.026, long * 0.78, edge]]) {
    const y = at[1] - 0.02, line = [[0, 0, 0.004], [0.3, 0.1, 0.03], [0.82, 0.6, 0.05], [0.84, 0.62, 0.05], [0.94, 0.8, 0.054], [1, 1, 0.056]].map(([t, k, z]) => [at[0] + dx * (0.3 + 0.7 * k), y - l * t, at[2] + z, w * (0.8 + 0.35 * k)]);
    p.put(strip(line, (r) => (r === 3 ? last : colour), hang, { look: [0, 0, 1] }));
  }
}
/** The top of a robe: cloth that crosses in front, its broad collar runs from the neck down to the belt, the left side on top. */
export function crossed(p, cloth, edge, { off = 0.022 } = {}) {
  const rows = [[1.53, 1.5], [1.475, 1.35], [1.39, 0.95], [1.3, 0.5], [1.2, 0.03], [1.1, 0], [1.0, 0]];
  front(p, rows, cloth, { off, lapel: edge, wide: [0.5, 0.62, 0.66, 0.62, 0.5] });
  patch(p, [[1.215, -0.34, 0.5], [1.16, -0.66, 0.0], [1.1, -1.0, -0.42], [1.04, -1.3, -0.78]], edge, { off: off + 0.012, thick: 0.008, steps: 1 });
}
/** Rows for arms(): a bare or clothed arm ends in cloth strips round the wrist. */
export const wrapped = (from, cloth, line) => [[from, 0.001, cloth], [from + 0.005, 0.007, cloth], [from + 0.1, 0.006, line], [from + 0.135, 0.008, cloth], [from + 0.24, 0.006, line], [from + 0.275, 0.008, cloth], [1.95, 0.007, cloth], [1.97, 0.001, cloth]];
/** Loose trousers that fall straight or are gathered at the ankle. top: how loose on the thigh; less under a robe. */
export function wideTrousers(p, colour, { full = 0.04, waist = 1.03, end = 1.84, gather = false, cuff = colour, top = 0.5 } = {}) {
  belly(p, [[waist, 0.01], [0.93, 0.016], [0.86, 0.01]], colour);
  const fold = (v) => [v, v * 1.25, v, v * 0.85, v, v * 1.2, v, v * 0.9];
  legs(p, [[-0.08, 0.006, colour], [0.2, full * top, colour], [0.62, fold(full * (0.35 + top)), colour], [1.05, fold(full), colour], [1.45, fold(full * 1.15), colour], ...(gather ? [[end - 0.1, fold(full * 1.05), colour], [end - 0.02, 0.014, cuff], [end, 0.014, cuff]] : [[end - 0.07, fold(full * 1.2), cuff], [end, fold(full * 1.2), colour]]), [end + 0.005, 0.002, colour]]);
}
/** An open folding fan; it stands up from the fist and shows its face to the front. */
export function fan(p, side, { leaf, rib, edge }) {
  inHand(p, side, (g) => {
    const s = side === "l" ? 1 : -1, n = 12, from = add(g, [0, 0.0, 0.03]), spot = (r, i, z) => { const a = ((-62 + (136 * i) / n) * Math.PI) / 180; return add(from, [s * Math.sin(a) * r, Math.cos(a) * r, 0.014 * (r / 0.26) * (i % 2) + z]); };
    const rows = (z) => [0.02, 0.11, 0.235, 0.26].map((r) => Array.from({ length: n + 1 }, (_, i) => spot(r, i, z)));
    const a = rows(0.004), b = rows(-0.003), flip = s > 0;
    return [slab(flip ? b : a, flip ? a : b, `hand_${side}`, { colour: (r, c) => (r === 0 ? (c % 2 ? rib : edge) : r === 2 ? edge : leaf), lining: leaf })];
  });
}
/** A plain long staff with a wrapped grip and metal ends; it stands on the floor beside the foot. */
export function longStaff(p, side, { wood, wrap, metal, high = 1.86 }) {
  inHand(p, side, (g, w) => {
    const bone = `hand_${side}`, low = w.ground + 0.015, at = (y) => [g[0], y, g[2] + (y - g[1]) * 0.05], rod = (a, b, r, c) => tube([at(a), at(b)], r, c, bone, { n: 6 });
    return [rod(low, low + high, 0.0145, wood), rod(low - 0.004, low + 0.08, 0.018, metal), rod(low + high - 0.08, low + high + 0.004, 0.018, metal), rod(g[1] - 0.17, g[1] + 0.17, 0.0175, wrap), rod(low + high - 0.3, low + high - 0.26, 0.0175, wrap)];
  });
}
/** How a long gown moves: nearly all the way with the thighs, so no knee comes through in a low stance. */
export const gownMove = (p) => robeBones(p.F, { most: 0.96, shin: 0.2, wide: 0.11 });
/** A weapon in the right hand: the arm carries it as a recipe person does, and swings it in the blow. */
export const carry = (p, style) => holdArm(p, "r", THINGS[style].hold);
export function finishArmed(p, style) { const done = finish(p); done.hold.strike = { ...done.hold.strike, ...blowOf(style) }; return done; }
