// A blow with the thing in the hand: a sword, a hammer, an axe. Not a fist that takes its sword along, but a cut:
// up over the shoulder and held there, through in one rush, straight on the foe, on to the other hip, and home.
import { MOVES, stand } from "/smooth/sculpt/person-moves.js";
import { bonesOf } from "/facet/hero.js";
import { aim, fingers, mul, placeOf, reach, roll, settle, shaftOf, turn } from "./moves.js";

const { min, max, hypot } = Math, less = (a, b) => a.map((v, i) => v - b[i]), unit = (v) => { const l = hypot(...v) || 1; return v.map((x) => x / l); };
// [when, the hand from the right shoulder in arm's lengths (to his left, up, ahead), where the point looks, lean, twist].
// The times are those of beatsOf() in actions.js: the wind-up stands at 0.27, the blow lands at 0.43.
const CUT = [
  [0, [0.05, -0.8, 0.3], [0, -0.5, 1], 0, 0],
  [0.14, [-0.1, -0.1, 0.45], [-0.1, 1, 0.1], -3, -12],
  [0.27, [-0.06, 0.42, 0], [0.25, 0.4, -1], -9, -24],
  [0.36, [-0.02, 0.56, 0.36], [0.05, 1, -0.25], 2, -2],
  [0.43, [0.3, -0.06, 0.9], [0.1, -0.12, 1], 13, 14],
  [0.53, [0.62, -0.62, 0.55], [0.75, -0.5, 0.6], 16, 20],
  [0.72, [0.52, -0.56, 0.55], [0.6, -0.2, 0.8], 10, 13],
  [0.87, [0.15, -0.62, 0.5], [0.1, -0.1, 1], 3, 3],
  [1, [0.05, -0.8, 0.3], [0, -0.5, 1], 0, 0],
];
// A heavy chop: all of him goes up and over with it, and the point ends on the ground.
const CHOP = [
  [0, [0.05, -0.8, 0.3], [0, -0.5, 1], 0, 0], [0.14, [0, 0.2, 0.3], [0, 1, 0], -8, -8], [0.27, [0.12, 0.72, -0.12], [0.1, 0.35, -1], -20, -16], [0.36, [0.16, 0.66, 0.6], [0.05, 1, 0.1], 0, -2],
  [0.43, [0.22, -0.1, 0.92], [0.05, -0.1, 1], 24, 14], [0.53, [0.24, -0.72, 0.64], [0.05, -0.62, 1], 38, 16], [0.72, [0.2, -0.76, 0.56], [0.05, -0.55, 1], 30, 12], [0.87, [0.1, -0.74, 0.44], [0, -0.3, 1], 8, 3], [1, [0.05, -0.8, 0.3], [0, -0.5, 1], 0, 0],
];
// A stab: low and coiled, the point on the foe all the time, and the other dagger comes after it.
const STAB = [
  [0, [0.05, -0.8, 0.3], [0, -0.3, 1], 0, 0], [0.14, [-0.12, -0.6, 0], [0.1, 0, 1], 8, -18], [0.27, [-0.16, -0.5, -0.4], [0.12, 0.08, 1], 14, -36], [0.36, [0, -0.3, 0.3], [0.06, 0.1, 1], 16, 0],
  [0.43, [0.2, -0.02, 0.97], [0, 0.06, 1], 20, 34], [0.53, [0.05, -0.36, 0.1], [0.05, 0.1, 1], 20, -22], [0.72, [0.02, -0.5, 0.16], [0, 0.1, 1], 12, -12], [0.87, [0.05, -0.7, 0.3], [0, -0.1, 1], 4, -2], [1, [0.05, -0.8, 0.3], [0, -0.3, 1], 0, 0],
];
// The bare fist: pulled to the ribs with the whole side turned away, then in one line from the back heel to the knuckles.
const PUNCH = [
  [0, [0.05, -0.9, 0.2], [0, 0, 1], 0, 0], [0.14, [-0.08, -0.56, 0.06], [0, 0, 1], -2, -18], [0.27, [-0.1, -0.4, -0.34], [0, 0, 1], -5, -38], [0.36, [0.03, -0.16, 0.42], [0, 0, 1], 6, 4],
  [0.43, [0.24, 0.02, 0.98], [0, 0, 1], 15, 36], [0.53, [0.24, -0.02, 0.96], [0, 0, 1], 15, 35], [0.72, [0.12, -0.4, 0.55], [0, 0, 1], 7, 12], [0.87, [0.06, -0.75, 0.32], [0, 0, 1], 2, 2], [1, [0.05, -0.9, 0.2], [0, 0, 1], 0, 0],
];
// A staff, a spear, a fork: drawn back low, then the whole length of it goes at the foe and slides through the front hand.
const PUSH = [
  [0, [0.05, -0.7, 0.35], [0, 0.6, 1], 0, 0], [0.14, [-0.1, -0.78, 0.04], [0.16, 0.3, 1], -4, -14], [0.27, [-0.16, -0.76, -0.3], [0.2, 0.14, 1], -10, -26], [0.36, [-0.03, -0.54, 0.13], [0.14, 0.14, 1], 4, -30],
  [0.43, [0.38, -0.5, 0.52], [0.05, 0.02, 1], 25, -75], [0.53, [0.38, -0.5, 0.52], [0.05, 0.02, 1], 25, -75], [0.72, [0.1, -0.58, 0.16], [0.14, 0.2, 1], 9, -40], [0.87, [0.05, -0.66, 0.26], [0.1, 0.45, 1], 2, -12], [1, [0.05, -0.7, 0.35], [0, 0.6, 1], 0, 0],
];
/** How far before the back hand the front hand holds the pole: the pole slides through it. */
const slide = (t) => { const q = min(1, max(0, t < 0.45 ? (t - 0.33) / 0.1 : 1 - (t - 0.55) / 0.2)); return 0.42 - 0.22 * q * q * (3 - 2 * q); };
// Who cuts, who pushes, and how far from the first hand a second one takes hold (metres, towards the head of the axe).
const POLES = ["wizard", "farmhand", "guard", "farmer"], WHO = { knight: CUT, viking: CHOP, swordsman: CUT, smith: CUT, king: CUT, builder: CUT, mechanic: CUT, chef: CUT, rogue: STAB, firefighter: CUT, wizard: PUSH, farmhand: PUSH, guard: PUSH, farmer: PUSH }, TURNED = { firefighter: -1 }, SECOND = { firefighter: -0.2, wizard: 0.36, farmhand: 0.36, guard: 0.36, farmer: 0.36 };
/** Whose job is a blow too: it gets the streak of the blade. */
export const SWINGS = ["knight", "viking", "swordsman", "smith", "builder", "firefighter"];

/** Where the edge goes: square to the blade, over the head and down. */
const DOWN = (d) => { const o = [0.25, -d[2], d[1]], a = o.reduce((s, v, i) => s + v * d[i], 0); return unit(o.map((v, i) => v - a * d[i])); };
/** The drawn numbers at t, soft through every key, so the hand goes in one arc. */
function between(keys, t) {
  let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= t) i += 1;
  const at = (n) => keys[min(keys.length - 1, max(0, n))], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], w = c[0] - b[0], q = min(1, max(0, (t - b[0]) / w));
  const one = (pick) => { const [y0, y1, y2, y3] = [a, b, c, d].map(pick), m = b === a ? 0 : ((y2 - y0) / (c[0] - a[0])) * w, e = d === c ? 0 : ((y3 - y1) / (d[0] - b[0])) * w; return (2 * q ** 3 - 3 * q * q + 1) * y1 + (q ** 3 - 2 * q * q + q) * m + (3 * q * q - 2 * q ** 3) * y2 + (q ** 3 - q * q) * e; };
  const three = (k) => [0, 1, 2].map((n) => one((key) => key[k][n]));
  return { hand: three(1), point: unit(three(2)), lean: one((key) => key[3]), twist: one((key) => key[4]) };
}

/** A staff, a spear and a fork are walked with: the foot of it stands on the ground while he goes past it, then it swings ahead. */
function walkWith(bones, shaft, points, hand) {
  const low = -Math.min(...points.map((p) => less(p, hand).reduce((s, v, i) => s + (v - shaft.at[i]) * shaft.way[i], 0))), sole = 0;
  const hold = (p, foot, z) => { // the hand finds its height by the length of the staff; the hips of the pose are at their rest height
    const x = -0.34, high = Math.sqrt(max(0.01, low ** 2 - (z - foot[1]) ** 2)) + sole + foot[0];
    reach(bones, p, "r", [x, high, z], 1, [-0.8, -1, -0.5]); aim(bones, p, "r", shaft.way, [0, high - foot[0], z - foot[1]]); fingers(p, "r", 1); return settle(bones, p, "r", 40);
  };
  const walk = MOVES.walk.pose, idle = MOVES.idle.pose; MOVES.idle.held = idle;
  MOVES.idle.pose = (t) => hold(idle(t), [0, 0.24], 0.2);
  MOVES.walk.pose = (t) => { const u = (((t + 0.06) % 1) + 1) % 1, stands = u < 0.56, q = stands ? u / 0.56 : (u - 0.56) / 0.44, s = q * q * (3 - 2 * q); return hold(walk(t), stands ? [0, 0.5 - 0.62 * q] : [0.13 * Math.sin(Math.PI * q), -0.12 + 0.62 * s], stands ? 0.36 - 0.2 * q : 0.16 + 0.2 * s); };
}
/** Who holds something up when he cheers holds it up straight. */
function raise(bones, way, side = "r") { const cheer = MOVES.cheer.pose; MOVES.cheer.pose = (t) => { const p = cheer(t); aim(bones, p, side, way, [-0.25, 1, 0.12]); return settle(bones, p, side, 20); }; }
/** Puts the cut in the place of the strike, for who has something to cut with. Returns where its edge runs, for the smear. */
export function cutOf(id, person) {
  const keys = WHO[id] || (POLES.includes(id) ? undefined : PUNCH), cuts = keys === CUT || keys === CHOP, bones = bonesOf(person.frame), pole = POLES.includes(id), shaft = (keys || pole) && shaftOf(person, bones); if (!shaft) return keys ? punchOf(bones) : null;
  const points = person.pieces.filter((p) => p.bones.every((b) => b.length === 1 && b[0][0] === "hand_r")).flatMap((p) => p.points);
  if (pole) { const run = MOVES.run.pose; MOVES.run.pose = (t) => { const p = run(t); aim(bones, p, "r", shaft.way, [-0.12, 0.12, 1]); return settle(bones, p, "r"); }; } // level at his side, not in front of his face
  const at = (n) => bones.find((b) => b.name === n).at, long = hypot(...less(at("forearm_r"), at("upperarm_r"))) + hypot(...less(at("hand_r"), at("forearm_r"))) + 0.078;
  if (["wizard", "guard", "farmer"].includes(id)) walkWith(bones, shaft, points, at("hand_r"));
  const along = points.map((p) => less(p, at("hand_r")).reduce((s, v, i) => s + (v - shaft.at[i]) * shaft.way[i], 0)), ends = [Math.min(...along), Math.max(...along)];
  // The point is the far end; of a staff, held in its middle, the head.
  const far = keys !== PUSH && -ends[0] > ends[1] ? -1 : 1, way = shaft.way.map((v) => v * far), reachOf = far < 0 ? -ends[0] : ends[1], first = MOVES.strike.pose; raise(bones, way);
  // The edge leads, not the flat: across the far end, the way that is widest; of an axe or a hammer, where its head hangs over.
  const head = points.filter((p, i) => along[i] * far > reachOf * 0.55).map((p) => { const v = less(less(p, at("hand_r")), shaft.at), a = v.reduce((s, x, i) => s + x * way[i], 0); return v.map((x, i) => x - way[i] * a); });
  const edge = head.reduce((a, b) => (hypot(...b) > hypot(...a) ? b : a), [0, 0, 0]), even = Math.min(...head.map((v) => v.reduce((s, x, i) => s + x * edge[i], 0))) < -0.7 * hypot(...edge) ** 2;
  const other = keys === STAB && shaftOf(person, bones, "l"), heavy = other && person.pieces.filter((p) => p.bones.every((b) => b.length === 1 && b[0][0] === "hand_l")).flatMap((p) => p.points).map((p) => less(less(p, at("hand_l")), other.at).reduce((s, v, i) => s + v * other.way[i], 0)); if (other && -Math.min(...heavy) > Math.max(...heavy)) other.way = other.way.map((v) => -v);
  Object.assign(MOVES.strike, { frames: 72 }); // so quick a way needs more places than a punch
  MOVES.strike.pose = (t) => {
    const p = first(t), k0 = min(1, max(0, min(t / 0.14, (1 - t) / 0.2))), k = k0 * k0 * (3 - 2 * k0), q = between(keys, t);
    p.spine = mul(p.spine, turn(q.lean * 0.4, q.twist * 0.3)); p.chest = mul(p.chest, turn(q.lean * 0.4, q.twist * 0.4)); p.neck = mul(p.neck, turn(-q.lean * 0.3, -q.twist * 0.3)); p.head = mul(p.head, turn(-q.lean * 0.4, -q.twist * 0.4));
    if (!k && keys !== PUSH) return p;
    const from = stand(bones, p).get("upperarm_r").at;
    reach(bones, p, "r", from.map((v, i) => v + q.hand[i] * long), k, cuts ? [-1, -0.5, -0.3] : [-0.7, -1, -0.7]); aim(bones, p, "r", way, q.point, keys !== PUSH ? k : 1);
    if (cuts && hypot(...edge) > 0.02) { const s = TURNED[id] || (even && placeOf(bones, p, "r", edge).reduce((n, v, i) => n + (v - placeOf(bones, p, "r", [0, 0, 0])[i]) * DOWN(q.point)[i], 0) < 0 ? -1 : 1); roll(bones, p, "r", way, edge, DOWN(q.point).map((v) => v * s), k); }
    settle(bones, p, "r", 70, keys === PUSH ? 72 : 68); fingers(p, "r", 1);
    if (SECOND[id]) { reach(bones, p, "l", placeOf(bones, p, "r", shaft.at.map((v, i) => v + way[i] * (keys === PUSH ? slide(t) : SECOND[id]))), k, keys === CUT ? undefined : [0.35, -1, -0.2]); fingers(p, "l", k); if (keys === CUT) settle(bones, p, "l"); }
    if (keys === STAB) { // the second dagger
      const s = min(1, max(0, 1 - Math.abs(t - 0.55) / 0.12)), e = s * s * (3 - 2 * s), l = stand(bones, p).get("upperarm_l").at; reach(bones, p, "l", l.map((v, i) => v + ([0.1, -0.5, 0.2][i] * (1 - e) + [-0.16, -0.06, 0.96][i] * e) * long), k); if (other) { aim(bones, p, "l", other.way, [0, 0.04, 1], k); settle(bones, p, "l"); } fingers(p, "l", 1);
    }
    return p;
  };
  if (!cuts) return { base: shaft.at, tip: shaft.at.map((v, i) => v + way[i] * reachOf), rush: true };
  return { base: shaft.at.map((v, i) => v + way[i] * reachOf * (/^(knight|viking|swordsman|rogue)$/.test(id) ? 0.3 : 0.72)), tip: shaft.at.map((v, i) => v + way[i] * reachOf) };
}
/** Who has nothing to cut with strikes with the fist, whatever small thing is in it. */
function punchOf(bones) {
  const at = (n) => bones.find((b) => b.name === n).at, fore = less(at("hand_r"), at("forearm_r")), way = unit(fore), long = hypot(...less(at("forearm_r"), at("upperarm_r"))) + hypot(...fore) + 0.078, first = MOVES.strike.pose;
  Object.assign(MOVES.strike, { frames: 72 });
  MOVES.strike.pose = (t) => {
    const p = first(t), k0 = min(1, max(0, min(t / 0.14, (1 - t) / 0.2))), k = k0 * k0 * (3 - 2 * k0), q = between(PUNCH, t); if (!k) return p;
    p.hips = mul(p.hips, turn(0, q.twist * 0.2)); p.spine = mul(p.spine, turn(q.lean * 0.3, q.twist * 0.2)); p.chest = mul(p.chest, turn(q.lean * 0.3, q.twist * 0.3)); p.neck = mul(p.neck, turn(-q.lean * 0.2, -q.twist * 0.3)); p.head = mul(p.head, turn(-q.lean * 0.3, -q.twist * 0.4));
    const from = stand(bones, p).get("upperarm_r").at; reach(bones, p, "r", from.map((v, i) => v + q.hand[i] * long), k, [-0.6, -1, -0.5]); const flat = min(1, max(0, 1 - Math.abs(t - 0.48) / 0.12)); if (flat) { aim(bones, p, "r", way, [0, 0.03, 1], flat); roll(bones, p, "r", way, less(at("index_r"), at("little_r")), [0.3, 1, 0], flat); } fingers(p, "r", 1); return p; // at the hit the wrist is straight and the thumb is up
  };
  return { base: way.map((v) => v * 0.02), tip: way.map((v) => v * 0.15), rush: true, fist: true };
}
