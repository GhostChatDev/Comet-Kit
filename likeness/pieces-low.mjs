// What he wears next to the body: baggy trousers, wraps on shins and arms, half gloves, ankle boots.
import { along, pair, share } from "../site/facet/kit.js";
import { armShare, legShare } from "../site/facet/wear.js";
import { robeBones } from "../site/facet/medieval-wear.js";
import { cloth, drape } from "./fit.mjs";
import { strongGlove } from "./pieces-hand.mjs";

const { sin, cos, PI, sqrt, max } = Math;
/** How far an oval reaches at an angle (0 to the front). */
export const oval = (a, w, d) => 1 / sqrt((sin(a) / w) ** 2 + (cos(a) / d) ** 2);
/** Rings along a limb: rows of [t, half width, half depth, gap]; t counts joints (1 the elbow or the knee). They begin behind, so the seam lies there. */
export const limbRings = (joints, rows, n) => rows.map(([t, w = 0, d = w, gap]) => { const { p, out, fore } = along(joints, t); return Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * PI + PI; return { o: p, d: [0, 1, 2].map((k) => out[k] * sin(a) + fore[k] * cos(a)), least: w ? oval(a, w, d) : 0, gap }; }); });
const tOf = (joints, y) => { for (let i = 0; i + 1 < joints.length; i += 1) if (y >= joints[i + 1][1] || i === joints.length - 2) return i + (joints[i][1] - y) / (joints[i][1] - joints[i + 1][1]); return 0; };
const legsOf = (b) => { const J = b.frame.joints; return [J.hip, J.knee, J.ankle]; }, armsOf = (b) => { const J = b.frame.joints; return [J.shoulder, J.elbow, J.wrist]; };
// Shares of the bones at a place beside a limb.
const nearest = (joints, own) => (p) => { let best = 9, t = 0; for (let s = -0.3; s <= joints.length - 1 + 0.1; s += 0.05) { const q = along(joints, s).p, far = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (far < best) { best = far; t = s; } } return own(t); };

/** Every maker gives a list of { piece, rows, net, regions, closed, region, both } to dress() in wardrobe.mjs. */
const tube = (name, rows, c, under, regions, region, bones, how = {}) => { const net = drape(rows, under, regions, { thick: 0.006, closed: true, most: 0.3, ...how }); return { piece: cloth(name, net, bones, { closed: true, ...how }), rows, net, regions, closed: true, region, both: true, most: how.most ?? 0.3 }; };

export function trousers(c, b, under) {
  const joints = legsOf(b), k = b.wide, top = c.from * 1.8, low = c.to * 1.8, half = c.width / 2 * k, step = (h) => tOf(joints, b.at(h));
  const rows = limbRings(joints, [[step(top), 0.05 * k, 0.09 * k], [step(0.86), 0.072 * k, 0.11 * k], [step(0.62), 0.098 * k, 0.125 * k], [step(0.5), half * 0.86, 0.135 * k], [step(low + 0.075), half * 0.95, 0.142 * k], [step(low + 0.022), half * 0.86, 0.125 * k], [step(low), half * 0.62, 0.085 * k]], 12);
  // Both legs of the trousers touch in the middle and do not run through each other.
  const limit = (p, far) => (p.d[0] < 0 ? Math.min(far, max(0.02, (p.o[0] + 0.001) / -p.d[0])) : far);
  // Low down the legs of the trousers are so full that they meet.
  rows.forEach((row, r) => { if (r > 1 && r < 6) for (const p of row) if (p.d[0] < -0.3) p.least = Math.min(0.165 * k, (p.o[0] + 0.001) / -p.d[0]); });
  const robe = robeBones(b.frame), leg = nearest(joints, legShare);
  // The seat: one ring round the hips and both thighs, so that no skin shows where the coat opens.
  const seat = [[1.045, 0.1, 0.1], [0.97, 0.1, 0.1], [0.88, 0.1, 0.1], [0.78, 0.1, 0.1], [0.7, 0.12, 0.1]].map(([y, w, d]) => Array.from({ length: 16 }, (_, i) => { const a = ((i + 0.5) / 16) * 2 * PI + PI; return { o: [0, b.at(y), 0], d: [sin(a), 0, cos(a)], least: oval(a, w * k, d * k), gap: 0.002 }; })), net = drape(seat, under, ["trunk", "legs"], { thick: 0.004, closed: true, most: 0.3 });
  const hips = { piece: cloth("seat", net, robe, { closed: true }), rows: seat, net, regions: ["trunk", "legs"], closed: true, region: "trunk", most: 0.3 };
  return [hips, tube("trousers", rows, c, under, ["legs"], "legs", (p) => (p[1] > b.frame.spine.hips - 0.12 ? robe(p) : leg(p)), { limit, deco: { folds: "gather", shade: 0.5 } })];
}

const turns = (from, to, n, gap) => Array.from({ length: n * 2 + 1 }, (_, i) => [from + ((to - from) * i) / (n * 2), 0, 0, gap + (i % 2 ? 0.0035 : 0)]);
export function legWraps(c, b, under) { const j = legsOf(b), rows = limbRings(j, turns(tOf(j, b.at(c.from * 1.8)), tOf(j, b.at(c.to * 1.8)), 4, 0.002), 8); return [tube("legwraps", rows, c, under, ["legs"], "legs", nearest(j, legShare), { thick: 0.004, deco: { turns: 5 } })]; }
export function armWraps(c, b, under) { const j = armsOf(b), rows = limbRings(j, turns(1.02, 1.9, 4, 0.002), 8); return [tube("armwraps", rows, c, under, ["arms"], "arms", nearest(j, armShare), { thick: 0.004, deco: { turns: 5 } })]; }
export function gloves(c, b, under) {
  if (b.strong) return [{ piece: strongGlove(b.frame.joints, b.strong, under), regions: [], region: "arms", both: true }];
  const j = armsOf(b), rows = limbRings(j, [[1.84, 0.033, 0.036, 0.002], [1.9, 0.033, 0.036, 0.002], [1.99, 0.028, 0.033, 0.002], [2.04, 0.027, 0.034, 0.001]], 8);
  return [{ ...tube("gloves", rows, c, under, ["arms"], "arms", nearest(j, share([[-9, "forearm_l"], [1.98, "hand_l", 0.1]])), { thick: 0.004 }), palms: true }];
}

export function boots(c, b, under) {
  const j = legsOf(b), J = b.frame.joints, k = b.frame.foot.long / 0.29, turn = 0.13, top = tOf(j, b.at(c.from * 1.8)), own = (p) => (p[1] > J.ankle[1] * 0.9 ? legShare(tOf(j, p[1])) : [["foot_l", 1]]);
  const shaft = limbRings(j, [[top, 0.047 * k, 0.052 * k, 0.003], [top + 0.06, 0.047 * k, 0.052 * k, 0.003], [1.9, 0.043 * k, 0.048 * k, 0.002], [2.02, 0.038 * k, 0.042 * k, 0.001]], 8);
  // The shoe, drawn in clean planes: a flat top, two slopes, upright sides, a blunt toe. The bare foot is taken away.
  // Slices from the heel to the toe: [how far, half width, height].
  const [x, , z] = J.ankle, at = (f, s, y) => [x + (s * cos(turn) + f * sin(turn)) * k, y * k, z + (f * cos(turn) - s * sin(turn)) * k], ring = ([f, w, h], t = 0) => [[-0.5, 1], [0.5, 1], [1, 0.52], [1.04, 0], [-1.04, 0], [-1, 0.52]].map(([s, y]) => at(f, s * (w - t), y ? y * h - t : t));
  const slices = [[-0.078, 0.036, 0.085], [-0.06, 0.047, 0.108], [0.046, 0.047, 0.108], [0.098, 0.054, 0.062], [0.15, 0.06, 0.05], [0.186, 0.056, 0.044]], net = { outside: slices.map((r) => ring(r)), inside: slices.map((r) => ring(r, 0.004)) }, foot = () => [["foot_l", 1]];
  const shoe = cloth("shoe", net, foot, { closed: true, deco: { sole: true } });
  for (const [r, back] of [[0, false], [slices.length - 1, true]]) { const all = net.outside[r], start = shoe.points.length, list = all.map((_, i) => start + i); shoe.points.push(...all); shoe.uv.push(...all.map((_, i) => [0.1 + 0.03 * i, r ? 0.97 : 0.03])); shoe.bones.push(...all.map(foot)); shoe.faces.push({ v: back ? list.reverse() : list, chart: "shoe/out", c: "shoe" }); }
  return [tube("shaft", shaft, c, under, ["legs"], "legs", own, { thick: 0.005, most: 0.1, deco: { cuff: true } }), { piece: shoe, regions: [], region: "legs", both: true }].map((l) => ({ ...l, bare: "foot" }));
}
export { pair, tOf, nearest, armsOf };
