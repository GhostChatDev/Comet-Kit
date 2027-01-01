// One formula for every body: a drawn and dressed person is given other proportions, bone by bone.
// Each bone has its own measure (how long, how wide, how deep). A joint goes where its parent's measure takes it, and a
// point follows its bones by their shares, so clothes, hair and skin stay together whatever the body is.
import { sub, unit } from "./kit.js";
import { bonesOf } from "./hero.js";
import { MOVES, stand } from "../smooth/sculpt/person-moves.js";

// drawn: the table it begins with. Measures are shares of the drawn body: [wide, high, deep] for the trunk, [thick, long] for limbs.
export const BODIES = {
  woman: { drawn: "woman", tall: 1.7 },
  man: { drawn: "man", tall: 1.8 },
  child: {
    drawn: "man", tall: 1.2, young: 1, head: 1.14, neck: [0.56, 0.5, 0.56], chest: [0.62, 0.66, 0.66], spine: [0.69, 0.68, 0.74], hips: [0.66, 0.7, 0.68],
    upperarm: [0.66, 0.6], forearm: [0.68, 0.6], hand: 0.72, thigh: [0.68, 0.58], shin: [0.68, 0.6], foot: 0.76,
  },
};
const BUILDS = {
  normal: {},
  slim: { chest: [0.93, 1, 0.92], spine: [0.9, 1, 0.88], hips: [0.93, 1, 0.92], upperarm: [0.88, 1], forearm: [0.9, 1], thigh: [0.9, 1], shin: [0.92, 1], neck: [0.93, 1, 0.93] },
  strong: { head: 0.97, neck: [1.26, 0.9, 1.2], chest: [1.2, 1.03, 1.17], spine: [1.07, 1, 1.07], hips: [1.03, 1, 1.05], upperarm: [1.32, 1], forearm: [1.25, 1], hand: 1.14, thigh: [1.16, 0.98], shin: [1.16, 0.98], foot: 1.08 },
  stout: { neck: [1.12, 0.88, 1.12], chest: [1.13, 1, 1.22], spine: [1.4, 1, 1.66], hips: [1.24, 1, 1.42], upperarm: [1.16, 0.98], forearm: [1.12, 0.98], hand: 1.03, thigh: [1.16, 0.96], shin: [1.1, 0.96], foot: 1.04 },
};
export const BUILD_NAMES = Object.keys(BUILDS);
const PLAIN = { head: 1, hand: 1, foot: 1, neck: [1, 1, 1], chest: [1, 1, 1], spine: [1, 1, 1], hips: [1, 1, 1], upperarm: [1, 1], forearm: [1, 1], thigh: [1, 1], shin: [1, 1] };

/** The measures of a body and a build together. */
export function measures(body, build = "normal") {
  const a = { ...PLAIN, ...BODIES[body] }, b = { ...PLAIN, ...BUILDS[build] };
  return Object.fromEntries(Object.keys(PLAIN).map((k) => [k, Array.isArray(a[k]) ? a[k].map((v, i) => v * b[k][i]) : a[k] * b[k]]));
}

const HAND = /^(hand|index|middle|ring|little|thumb)/, END = { upperarm: "forearm", forearm: "hand", thigh: "shin", shin: "foot" };
const smooth = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

/** A young face, in shares of the head's height: a shorter jaw, round cheeks, a small nose, a higher forehead and large eyes. */
export function youngFace([x, y, z]) {
  let [X, Y, Z] = [x, y, z];
  const eye = 1 - Math.min(1, Math.hypot((Math.abs(x) - 0.146) / 0.16, (y - 0.455) / 0.15)), front = smooth((z - 0.1) / 0.15);
  if (eye > 0) { const k = 1 + 0.2 * smooth(eye * 1.6) * front; X = Math.sign(x) * (0.146 + (Math.abs(x) - 0.146) * k); Y = 0.455 + (y - 0.455) * k; }
  if (Y < 0.46) Y = 0.46 - (0.46 - Y) * (1 - 0.24 * smooth((0.46 - Y) / 0.3));
  X *= 1 + 0.15 * Math.exp(-(((y - 0.25) / 0.17) ** 2));
  if (Math.abs(x) < 0.06 && z > 0.4 && y > 0.2 && y < 0.5) Z = 0.4 + (z - 0.4) * 0.6;
  return [X, Y, Z];
}

/** The person with the measures of `body` and `build`, `tall` metres high. Things marked `held` keep their own shape and stay in the hand. */
export function reshape(person, { body = "man", build = "normal", tall } = {}) {
  const m = measures(body, build), young = BODIES[body].young, { frame } = person, H = frame.head, old = bonesOf(frame), by = new Map(old.map((b) => [b.name, b])), at = new Map();
  const local = young ? (q) => { const u = youngFace([(q[0] - H.at[0]) / H.high, (q[1] - H.at[1]) / H.high, (q[2] - H.at[2]) / H.high]); return u.map((v, k) => H.at[k] + v * H.high); } : (q) => q;
  const grow = (name) => {
    const side = name.slice(-2), kind = name.replace(/_[lr]$/, "");
    if (HAND.test(name)) return (v) => v.map((n) => n * m.hand);
    if (kind === "foot") return (v) => v.map((n) => n * m.foot);
    if (kind === "head") return (v) => v.map((n) => n * m.head);
    if (END[kind]) { const d = unit(sub(by.get(END[kind] + side).at, by.get(name).at)), [thick, long] = m[kind]; return (v) => { const along = v[0] * d[0] + v[1] * d[1] + v[2] * d[2]; return v.map((n, i) => n * thick + d[i] * along * (long - thick)); }; }
    return (v) => v.map((n, i) => n * m[kind][i]);
  };
  const scale = new Map(old.map((b) => [b.name, grow(b.name)]));
  for (const b of old) at.set(b.name, b.parent ? scale.get(b.parent)(sub(b.at, by.get(b.parent).at)).map((v, k) => v + at.get(b.parent)[k]) : [...b.at]);
  // The soles stand on the ground, and the crown is as high as asked.
  const lift = by.get("foot_l").at[1] * m.foot - at.get("foot_l")[1], crown = at.get("head")[1] + lift + (H.at[1] + H.high - by.get("head").at[1]) * m.head, k = tall ? tall / crown : 1;
  const put = ([x, y, z]) => [x * k, (y + lift) * k, z * k];
  const bones = old.map((b) => ({ ...b, at: put(at.get(b.name)) })), now = new Map(bones.map((b) => [b.name, b.at]));
  const move = (q, own) => {
    const out = [0, 0, 0], all = own.reduce((s, [, v]) => s + v, 0);
    for (const [name, part] of own) { const to = scale.get(name)(sub(name === "head" ? local(q) : q, by.get(name).at)), base = at.get(name); for (let i = 0; i < 3; i += 1) out[i] += ((to[i] + base[i]) * part) / all; }
    return put(out);
  };
  // A thing in the hand is as much smaller as the hand hangs lower, so that a staff still stands on the ground.
  const pose = { ...MOVES.idle.pose(0), ...person.hold?.idle }, high = (list, name) => stand(list, pose).get(name).at[1], heldBy = (name) => (high(bones, name) - groundOf(bones, pose, frame.foot.long * m.foot * k)) / (high(old, name) - groundOf(old, pose, frame.foot.long));
  const sizes = new Map(), sizeOf = (name) => { if (!sizes.has(name)) sizes.set(name, heldBy(name)); return sizes.get(name); };
  const pieces = person.pieces.map((piece) => {
    if (!piece.held) return { ...piece, points: piece.points.map((q, i) => move(q, piece.bones[i])) };
    const s = sizeOf(piece.held.bone), g = move(piece.held.grip, [[piece.held.bone, 1]]);
    return { ...piece, points: piece.points.map((q) => sub(q, piece.held.grip).map((v, i) => v * s + g[i])) };
  });
  const J = Object.fromEntries([["shoulder", "upperarm_l"], ["elbow", "forearm_l"], ["wrist", "hand_l"], ["hip", "thigh_l"], ["knee", "shin_l"], ["ankle", "foot_l"]].map(([n, b]) => [n, now.get(b)]));
  const spine = Object.fromEntries(["hips", "spine", "chest", "neck", "head"].map((n) => [n, now.get(n)[1]]));
  return { ...person, pieces, bones, frame: { joints: J, spine, head: { at: put(scale.get("head")(sub(H.at, by.get("head").at)).map((v, i) => v + at.get("head")[i])), high: H.high * m.head * k }, foot: { long: frame.foot.long * m.foot * k } } };
}

/** The height of the ground under a standing pose. */
function groundOf(bones, pose, long) {
  const all = stand(bones, pose);
  return Math.min(...["l", "r"].map((s) => { const f = all.get(`foot_${s}`), rest = bones.find((b) => b.name === `foot_${s}`).at[1], [x, y, z, w] = f.q; return Math.min(...[-0.22, 0.74].map((t) => { const v = [0, -rest, long * t], c = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return f.at[1] + v[1] + w * c[1] + z * c[0] - x * c[2]; })); }));
}
