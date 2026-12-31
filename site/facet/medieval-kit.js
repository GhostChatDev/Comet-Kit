// What all the medieval people share: skins and colours, frames, heads, limbs, simple solids, and the way to draw a thing
// where it is held in the standing pose.
import { MOVES, stand } from "../smooth/sculpt/person-moves.js";
import { skin, add, sub, unit, cross, mix, pair } from "./kit.js";
import { bonesOf } from "./hero.js";
import { TORSO, fist } from "./hero-body.js";
import { head, placer } from "./hero-head.js";

export const SKINS = {
  fair: [[240, 190, 160], [202, 134, 114]], peach: [[228, 164, 122], [188, 116, 88]], olive: [[206, 154, 108], [166, 114, 80]],
  tan: [[190, 128, 88], [150, 94, 66]], brown: [[146, 94, 66], [112, 68, 50]], deep: [[104, 68, 52], [76, 48, 40]],
};
const DARK = [40, 30, 34], WHITE = [236, 230, 218];
/** The whole palette of one person: the face's many names share few colours. */
export function colours({ tone = "peach", hair, lip, iris, ...own }) {
  const [light, deep] = SKINS[tone];
  return { skin: light, skinDeep: deep, socket: deep, earIn: deep, lipUp: deep, lipLow: deep, lip: lip || deep, eyeWhite: WHITE, light: WHITE, iris: iris || DARK, pupil: DARK, lash: DARK, dark: DARK, hair, brow: hair, ...own };
}

/** Our man's frames: sturdy, and broad. */
export const STURDY = {
  joints: { shoulder: [0.21, 1.43, -0.01], elbow: [0.392, 1.218, -0.018], wrist: [0.55, 1.026, 0.012], hip: [0.103, 0.93, -0.006], knee: [0.128, 0.49, 0.005], ankle: [0.148, 0.085, -0.02] },
  spine: { hips: 0.93, spine: 1.08, chest: 1.27, neck: 1.5, head: 1.57 }, head: { at: [0, 1.556, 0.03], high: 0.25 }, foot: { long: 0.29 },
};
export const BROAD = {
  joints: { shoulder: [0.234, 1.43, -0.01], elbow: [0.442, 1.232, -0.016], wrist: [0.622, 1.05, 0.014], hip: [0.116, 0.93, -0.006], knee: [0.156, 0.49, 0.006], ankle: [0.19, 0.085, -0.02] },
  spine: { hips: 0.93, spine: 1.08, chest: 1.27, neck: 1.5, head: 1.57 }, head: { at: [0, 1.556, 0.044], high: 0.25 }, foot: { long: 0.31 },
};
/** The man's trunk made wider and deeper; `belly` swells it below the ribs. */
export const trunkOf = (wide = 1.1, deep = 1.15, belly = 0) => TORSO.map((row) => row.map(([x, y, z]) => { const b = y < 1.2 && y > 0.88 ? belly * Math.sin(((1.2 - y) / 0.32) * Math.PI) : 0; return [x * (wide + b * 0.5), y, z * (deep + (z > 0 ? b * 2.6 : b * 0.3))]; }));

/** The man's head with bigger planes at the side. `wide`: how broad his face is. */
export function manHead(H, { frown = 0.6, brow = 1.1, wide = 1 } = {}) {
  const [skull, ...rest] = head(H, { kind: "man", frown, brow }), to = { 4: 3, 5: 3, 6: 7, 8: 7 };
  const points = skull.points.map((p, i) => { const c = i % 14, r = Math.floor(i / 14); return c > 2 && c < 12 && r in to ? skull.points[to[r] * 14 + c] : p; });
  return [{ ...skull, points }, ...rest].map((piece) => ({ ...piece, points: piece.points.map(([x, y, z]) => [x * wide, y, z]) }));
}
/** A man's neck that goes down into the chest. */
export const neck = (size = 1) => skin([[1.45, 0.105, 0.092, -0.022], [1.53, 0.08, 0.076, -0.004], [1.62, 0.068, 0.07, 0.014]].map(([y, w, d, z]) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * Math.PI; return [Math.sin(a) * w * size, y, z + Math.cos(a) * d * size]; })), (_, r) => [[["chest", 0.6], ["neck", 0.4]], [["neck", 1]], [["neck", 0.4], ["head", 0.6]]][r], { flip: true });

/** Both fists. */
export const fists = (J, size = 1.1, colour = "skin") => fist(J, size, colour).flatMap(pair);

/** Rings laid one over another: rows of [height, half width, half depth, middle z]. n corners. */
export function loft(rows, bones, { colour, n = 8, turn = 0.5, at = [0, 0, 0], top = true, bottom = true, fold = 0 } = {}) {
  const rings = rows.map(([y, w, d, z = 0, f = 0]) => Array.from({ length: n }, (_, i) => { const a = ((i + turn) / n) * 2 * Math.PI, k = 1 + (i % 2 ? 1 : -1) * (f || fold); return [at[0] + Math.sin(a) * w * k, at[1] + y, at[2] + z + Math.cos(a) * d * k]; }));
  return skin(rings, bones, { colour, top, bottom });
}
/** The same in the head's own measure. */
export function headLoft(H, rows, { colour, n = 10, ...how }) { const piece = loft(rows, "head", { colour, n, ...how }), to = placer(H); return { ...piece, points: piece.points.map(to) }; }
/** A round rod through drawn places: [point, radius]. */
export function rod(line, bones, colour, { n = 6, flat = 1 } = {}) {
  let across = null;
  return skin(line.map(([p, r], i) => {
    const d = unit(sub(line[Math.min(line.length - 1, i + 1)][0], line[Math.max(0, i - 1)][0]));
    across = across ? unit(sub(across, d.map((v) => v * (across[0] * d[0] + across[1] * d[1] + across[2] * d[2])))) : unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]));
    const up = cross(d, across);
    return Array.from({ length: n }, (_, k) => { const a = ((k + 0.5) / n) * Math.PI * 2; return add(add(p, across, Math.cos(a) * r), up, Math.sin(a) * r * flat); });
  }), bones, { colour, top: true, bottom: true });
}

// ---- Things that are held: drawn where they are in the standing pose, then brought back to the rest pose. ----
const RAD = Math.PI / 180;
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const about = (k, degrees) => { const h = (degrees * RAD) / 2, q = [0, 0, 0, Math.cos(h)]; q[k] = Math.sin(h); return q; };
/** A turn: forward swing (minus is forward), round the body, out from the body. */
export const quat = (x = 0, y = 0, z = 0) => mul(about(0, x), mul(about(1, y), about(2, z)));
const spin = (q, v) => { const [x, y, z, w] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
/** An arm held the same in idle and walk (and strike, if asked): `side` "l" or "r", how far the upper arm goes forward,
 *  how far the elbow bends, how far the arm stands out from the body. */
export function armHold(side, { swing = 0, bend = 75, out = 6, twist = 0 } = {}) {
  const s = side === "l" ? 1 : -1;
  return { [`upperarm_${side}`]: quat(-swing, 0, -s * (31 - out)), [`forearm_${side}`]: mul(quat(-bend, 0, 0), quat(0, s * twist, s * 5)) };
}
export const holdBoth = (...list) => { const all = Object.assign({}, ...list); return { idle: all, walk: all }; };
/** How a bone stands in the idle pose with the held arms: world(p) and back(p) between rest and standing. */
export function standing(F, hold, bone) {
  const bones = bonesOf(F), pose = stand(bones, { ...MOVES.idle.pose(0), ...(hold?.idle || {}) }).get(bone), rest = bones.find((b) => b.name === bone).at;
  const inverse = [-pose.q[0], -pose.q[1], -pose.q[2], pose.q[3]];
  return { world: (p) => add(pose.at, spin(pose.q, sub(p, rest))), back: (p) => add(rest, spin(inverse, sub(p, pose.at))), turn: (v) => spin(pose.q, v) };
}
/** The middle of the closed hand in the standing pose. */
export function grip(F, hold, side = "r", size = 1.1) {
  const { joints: J } = F, d = unit(sub(J.wrist, J.elbow)), out = unit(cross(d, [0, 0, 1])), o = out[0] < 0 ? out.map((v) => -v) : out;
  const p = add(add(J.wrist, d, 0.076 * size), o, -0.03 * size), s = standing(F, hold, `hand_${side}`);
  return { at: s.world(side === "l" ? p : [-p[0], p[1], p[2]]), ...s, bone: `hand_${side}` };
}
/** Pieces drawn in the standing pose, brought back to rest. */
export const held = (g, pieces) => pieces.map((piece) => ({ ...piece, points: piece.points.map(g.back) }));
export { add, sub, unit, cross, mix, pair, placer };
/** Hair pressed flat under a hat: nothing higher than `y` head heights. */
export const under = (H, pieces, y = 0.88) => [pieces].flat().map((p) => ({ ...p, points: p.points.map(([a, b, c]) => [a, Math.min(b, H.at[1] + y * H.high), c]) }));
