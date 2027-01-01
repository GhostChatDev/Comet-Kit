// The wardrobe of today, part one: a person is begun, dressed plane by plane and finished. Body, neck, face, hands, held things.
import { skin, whole, pair, limb, add, sub, unit, mirrored, slab } from "./kit.js";
import { TORSO, ARM, trunk, hand, fist, gripOf } from "./hero-body.js";
import { head } from "./hero-head.js";
import { headW, onFace } from "./heroine-head.js";
import { TORSO_W, ARM_W, WOMAN, armShareW, handW, neckW } from "./heroine-body.js";
import { MAN, bonesOf } from "./hero.js";
import { rowsAt, onTrunk, armShare, hangs } from "./wear.js";
import { MOVES, stand } from "../smooth/sculpt/person-moves.js";

const WHITE = [236, 231, 222], DARK = [40, 36, 44];
// The face is drawn in finer names; in a person they are these few.
const PLAIN = { socket: "skinDeep", earIn: "skinDeep", lipUp: "skinDeep", lipLow: "skinDeep", eyeWhite: "white", light: "white", pupil: "dark", lash: "dark", iris: "dark", brow: "hair" };

// Under clothes the chest is calmer than the bare one and the belly fuller: the front of the man's rows 3 to 7, column by column.
const EASE = { 3: [0.128, 0.136, 0.132, 0.09], 4: [0.124, 0.132, 0.126, 0.08], 5: [0.11, 0.118, 0.108, 0.064], 6: [0.106, 0.116, 0.096, 0.052], 7: [0.1, 0.11, 0.088, 0.044] };
const CLOTHED = TORSO.map((row, r) => row.map(([x, y, z], c) => [x, y, EASE[r] && c < 4 ? EASE[r][c] : z]));
/** A person begun. tone: [skin, deeper skin]; colours: the outfit's own names; lip: a woman's lip colour; wide: how broad; tall: how high. */
export function begin({ name, woman = false, tone, hair, colours, lip, wide = 1, tall = 1 }) {
  const F = woman ? WOMAN : MAN, out = [];
  const palette = { skin: tone[0], skinDeep: tone[1], white: WHITE, dark: DARK, hair, ...(woman && lip ? { lip } : {}), ...colours };
  const table = (woman ? TORSO_W : CLOTHED).map((row) => row.map(([x, y, z]) => [x * wide, y, z * (1 + (wide - 1) * (y < 1.2 ? 1.6 : 0.6))]));
  // h: a height named for the man, at the same place of this body.
  const from = [0, 0.855, 0.93, 1.08, 1.27, 1.5, 1.8], to = woman ? [0, 0.82, 0.9, 1.045, 1.21, 1.42, 1.7] : from;
  const h = (y) => { let i = 0; while (i < from.length - 2 && y > from[i + 1]) i += 1; return to[i] + ((to[i + 1] - to[i]) * (y - from[i])) / (from[i + 1] - from[i]); };
  return { name, woman, F, J: F.joints, Y: F.spine, H: F.head, table, wide, tall, h, out, palette, hold: null, put(...list) { out.push(...list.flat(2)); } };
}

/** The finished person for build(): face names folded together, the whole grown or shrunk to its height. */
export function finish(p) {
  const k = p.tall, grow = (v) => v.map((n) => n * k), F = p.F;
  const frame = { joints: Object.fromEntries(Object.entries(F.joints).map(([n, v]) => [n, grow(v)])), spine: Object.fromEntries(Object.entries(F.spine).map(([n, v]) => [n, v * k])), head: { at: grow(F.head.at), high: F.head.high * k }, foot: { long: F.foot.long * k } };
  const pieces = p.out.map((piece) => ({ ...piece, points: piece.points.map(grow), faces: piece.faces.map((f) => ({ ...f, c: (f.c === "lip" && p.palette.lip) ? "lip" : f.c === "lip" ? "skinDeep" : p.palette[f.c] ? f.c : PLAIN[f.c] || f.c })) }));
  const hold = p.hold && Object.fromEntries(Object.keys(MOVES).map((m) => [m, p.hold]));
  return { name: p.name, frame, pieces, palette: p.palette, hold };
}

// ---- turns of held arms ----
const RAD = Math.PI / 180;
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const about = (k, d) => { const q = [0, 0, 0, Math.cos((d * RAD) / 2)]; q[k] = Math.sin((d * RAD) / 2); return q; };
const turned = ([x, y, z, w], v) => { const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
/** Hold an arm still in every move. side "l" or "r"; forward: the upper arm swung to the front; out: away from the body; bend: the elbow; turnIn: the forearm towards the middle. */
export function armTurns(side, { forward = 0, out = 0, bend = 0, turnIn = 0 } = {}) {
  const s = side === "l" ? 1 : -1;
  return { [`upperarm_${side}`]: mul(about(0, -forward), about(2, -s * (31 - out))), [`forearm_${side}`]: mul(mul(about(1, -s * turnIn), about(0, -bend)), about(2, s * 5)) };
}
export function holdArm(p, side, how) { p.hold = { ...p.hold, ...armTurns(side, how) }; }

/** Where a bone stands in the idle pose, and the way between that pose and the rest pose. */
export function posed(p, bone) {
  const bones = bonesOf(p.F), rest = bones.find((b) => b.name === bone).at, W = stand(bones, { ...MOVES.idle.pose(0), ...p.hold }).get(bone), inv = [-W.q[0], -W.q[1], -W.q[2], W.q[3]];
  const all = stand(bones, { ...MOVES.idle.pose(0), ...p.hold }), foot = p.F.foot.long, ground = Math.min(...["l", "r"].flatMap((s) => { const f = all.get(`foot_${s}`); return [-0.22, 0.74].map((k) => f.at[1] + turned(f.q, [0, -p.J.ankle[1], foot * k])[1]); }));
  return { ground, at: W.at, q: W.q, to: (v) => add(turned(W.q, sub(v, rest)), W.at), back: (v) => add(turned(inv, sub(v, W.at)), rest), dir: (d) => turned(W.q, d) };
}
/** Things drawn as they are seen when the person stands, then hung on a bone. make(helper) returns pieces in that pose. */
export function onBone(p, bone, make) {
  const w = posed(p, bone);
  p.put(make(w).flat(2).map((piece) => ({ ...piece, points: piece.points.map(w.back), bones: piece.points.map(() => [[bone, 1]]) })));
}
/** A thing in a fist: make(grip, helper), grip is the middle of the closed hand when the person stands. */
export function inHand(p, side, make) {
  const g = gripOf(p.J, p.woman ? 0.86 : 1.08).p, at = side === "l" ? g : [-g[0], g[1], g[2]];
  const first = p.out.length;
  onBone(p, `hand_${side}`, (w) => make(w.to(at), w));
  // What is held says so: a smaller body (person-body.js) makes it smaller round the grip and leaves its shape alone.
  for (const piece of p.out.slice(first)) piece.held = { bone: `hand_${side}`, grip: at };
}

/** Hands: "open", "fist" or nothing, each side; colour: skin or a glove. */
export function hands(p, { left = "open", right = "open", colour = "skin", size } = {}) {
  const J = p.J;
  for (const [side, kind] of [["l", left], ["r", right]]) {
    if (!kind) continue;
    const list = kind === "fist" ? fist(J, size || (p.woman ? 0.86 : 1.08), colour) : p.woman ? handW(J, { palm: colour, fingers: colour }) : hand(J, size || 1.06, colour);
    p.put(side === "l" ? list : list.map(mirrored));
  }
}

const HOLE = [[0.142, 1.32, 0.044], [0.128, 1.379, 0.024], [0.128, 1.384, -0.04], [0.138, 1.32, -0.072], [0.137, 1.272, -0.05], [0.137, 1.272, 0.026]];
/** Both arms or their sleeves: rows of [t, how far off the arm (or a list), colour]. A row's colour paints the band that begins at it. */
export function arms(p, rows, { size = 1, ...how } = {}) {
  const J = p.J, joints = [J.shoulder, J.elbow, J.wrist], base = p.woman ? ARM_W : ARM, k = size * (p.woman ? 1 : 1.06) * (1 + (p.wide - 1) * 0.8);
  // Cloth lies flatter over the shoulder than the bare arm.
  const ease = (t) => (!p.woman && t < 0.3 ? 0.9 : 1), table = rows.map(([t, off]) => [t, rowsAt(base, [t])[0][1].map((v, i) => v * k * ease(t) + (Array.isArray(off) ? off[i % off.length] : off))]);
  const colour = (r) => rows[Math.max(0, Math.min(rows.length - 2, r))][2];
  if (!p.woman) { p.put(pair(skin(limb(joints, table), (_, r) => armShare(table[r][0]), { colour, ...how }))); return; }
  const mid = [0.135, 1.33, -0.022], o = rows[0][1], lift = (Array.isArray(o) ? o[0] : o) + 0.006, ring = HOLE.map((v) => add(v, unit([0.3, v[1] - mid[1], v[2] - mid[2]]), lift)).map(([x, y, z]) => [x * p.wide, y, z]);
  p.put(pair(skin([ring, ...limb(joints, table)], (_, r) => (r === 0 ? [["chest", 1]] : r === 1 && table[0][0] < 0.2 ? [["upperarm_l", 0.75], ["chest", 0.25]] : armShareW(table[r - 1][0])), { colour: (r) => colour(r - 1), ...how })));
}

/** The neck, down into the collar. */
export function neck(p) {
  if (p.woman) { p.put(neckW()); return; }
  const rows = [[1.45, 0.078, 0.072, -0.024], [1.53, 0.064, 0.062, -0.012], [1.62, 0.062, 0.064, 0.004]].map(([y, w, d, z]) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * Math.PI; return [Math.sin(a) * w * p.wide, y, z + Math.cos(a) * d]; }));
  p.put(skin(rows, (_, r) => [[["chest", 0.6], ["neck", 0.4]], [["neck", 1]], [["neck", 0.4], ["head", 0.6]]][r], { flip: true }));
}
/** Neck and face. look: how stern; brow: how thick. */
export function face(p, { brow = 1, frown = 0.3, look = 0, soft = p.woman } = {}) {
  neck(p);
  if (soft) { womanFace(p, look); return; }
  const [skull, ...rest] = head(p.H, { kind: "man", frown, brow }), wide = 14, to = { 4: 3, 5: 3, 6: 7, 8: 7 };
  const points = skull.points.map((q, i) => { const c = i % wide, r = Math.floor(i / wide); return c > 2 && c < 12 && r in to ? skull.points[to[r] * wide + c] : q; });
  p.put({ ...skull, points }, rest, mouth(p));
}
/** The line between a man's lips, its corners a little up. */
function mouth(p) {
  const at = ([x, y, z]) => [p.H.at[0] + x * p.H.high, p.H.at[1] + y * p.H.high, p.H.at[2] + z * p.H.high];
  const line = [[-0.098, 0.214, 0.392], [-0.052, 0.207, 0.41], [0, 0.206, 0.416], [0.052, 0.207, 0.41], [0.098, 0.214, 0.392]], points = [...line.map(([x, y, z], i) => at([x, y + (i && i < 4 ? 0.006 : 0.002), z])), ...line.map(([x, y, z], i) => at([x, y - (i && i < 4 ? 0.007 : 0.002), z]))];
  return { points, faces: [0, 1, 2, 3].map((i) => ({ v: [i, i + 5, i + 6, i + 1], c: "dark" })), bones: points.map(() => [["head", 1]]), open: true };
}

/** A woman's face with our own wider mouth, its corners up. */
function womanFace(p, look) {
  const own = headW(p.H, { look, eye: { open: 0.056, wide: 0.078 } }).filter((piece) => !(piece.points.length === 4 && piece.faces.every((f) => f.c === "lip")));
  // Each lip follows the face in four steps: an upper edge and a lower one.
  const xs = [-0.095, -0.048, 0, 0.048, 0.095], lips = (top, low, out) => {
    const at = (x, y, o) => [p.H.at[0] + x * p.H.high, p.H.at[1] + y * p.H.high, p.H.at[2] + (onFace(x, y) + o) * p.H.high], points = [...xs.map((x, i) => at(x, top[i], out[i])), ...xs.map((x, i) => at(x, low[i], out[i]))];
    return { points, faces: [0, 1, 2, 3].map((i) => ({ v: [i, i + 5, i + 6, i + 1], c: "lip" })), bones: points.map(() => [["head", 1]]), open: true };
  };
  const out = [0.006, 0.013, 0.016, 0.013, 0.006];
  p.put(own, lips([0.194, 0.192, 0.186, 0.192, 0.194], [0.19, 0.172, 0.17, 0.172, 0.19], out), lips([0.188, 0.168, 0.166, 0.168, 0.188], [0.186, 0.148, 0.14, 0.148, 0.186], out));
}

/** The body's outline as a garment: rows of the drawn torso from `from` to `to`, `off` further out; colour(row, k) with k 0 at the front, 6 at the back. */
export function shell(p, { off = 0.008, from = 0, to = p.woman ? 6 : 8, colour, cap = false }) {
  const rows = p.table.slice(from, to + 1).map((half, r) => half.map(([x, y, z], c) => { const l = Math.hypot(x, z) || 1; return [x + (c && c < 7 ? (x / l) * off : 0), y + (from + r < 3 ? off * 0.7 : 0), z + (z / l) * off]; }));
  const name = typeof colour === "function" ? (r, c) => colour(r + from, Math.min(c, 13 - c)) : colour;
  p.put(skin(whole(rows), (q) => trunk(q[1], p.Y), { colour: name, bottom: cap }));
}

/** A flat piece laid on the chest or back: rows of [height, u from, u to]; u goes round the body, 0 the front's middle, 7 the back's, minus his right. */
export function patch(p, rows, colour, { off = 0.02, thick = 0.008, steps = 2 } = {}) {
  const table = p.table, at = (y, u, o) => onTrunk(u, p.h(y), o, table);
  const net = (o) => rows.map(([y, a, b]) => Array.from({ length: steps + 1 }, (_, i) => at(y, a + ((b - a) * i) / steps, o)));
  p.put(slab(net(off + thick), net(off), (q) => trunk(q[1], p.Y), { colour }));
}
/** hangs() of wear.js with its shares made to add up to one: it leaves the very small ones out. */
export function hanging(p) {
  const hang = hangs(p.Y, p.J);
  return (q) => { const own = hang(q), all = own.reduce((s, [, v]) => s + v, 0); return own.map(([b, v]) => [b, v / all]); };
}
/** A garment below the hips: rows of [height, how far off the hips, flare]; it goes with the thighs, or as `move` says. open: the front is left open. */
export function skirt(p, rows, colour, { open = false, lining = colour, closedTop = false, move } = {}) {
  const Y = p.Y, hip = p.h(0.93), hang = move || hanging(p), bones = (q) => (q[1] > Y.hips ? trunk(q[1], Y) : hang(q));
  const ring = (y, off, flare) => { const yy = p.h(y), ringAt = whole([Array.from({ length: 8 }, (_, c) => onTrunk(c, Math.max(yy, hip), off, p.table))])[0], k = 1 + flare * Math.max(0, hip - yy); return ringAt.map(([x, , z]) => [x * k, yy, (z + 0.012) * k - 0.012]); };
  const list = rows.map(([y, off, flare = 0]) => ring(y, off, flare)), name = typeof colour === "function" ? colour : () => colour;
  const outer = skin(list, bones, { colour: (r, c) => (open && (c === 0 || c === 13) ? null : name(r, Math.min(c, 13 - c))) });
  const inner = skin(rows.map(([y, off, flare = 0]) => ring(y, off - 0.008, flare)), bones, { colour: (r, c) => (open && (c === 0 || c === 13) ? null : typeof lining === "function" ? lining(r, Math.min(c, 13 - c)) : lining) });
  p.put({ ...outer, open: true }, { ...inner, open: true, faces: inner.faces.map((f) => ({ ...f, v: [...f.v].reverse() })) });
  // The hem, so that it has thickness.
  const [y, off, flare = 0] = rows[rows.length - 1];
  p.put({ ...skin([ring(y, off, flare), ring(y, off - 0.008, flare)], bones, { colour: (_, c) => (open && (c === 0 || c === 13) ? null : name(rows.length - 2, 0)), flip: true }), open: true });
}
