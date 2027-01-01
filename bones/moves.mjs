// The moves on our bones: stand, walk and strike are those of our people (site/smooth/sculpt/person-moves.js), the hit is drawn here.
// Cloth on chains gets its swing from swing.mjs, so every move comes out complete, ready for a file.
import { MOVES as OURS, arms, close, legs, movesOf, mul, turn } from "../site/smooth/sculpt/person-moves.js";
import { bonesOf } from "../site/facet/hero.js";
import { swing } from "./swing.mjs";
import { carries, worldAt } from "./world.mjs";

// He takes a blow on the chest, as key poses: [when, values]. Degrees; lean and head: minus is back; arms: minus is forward.
const REST = { lean: 0, twist: 0, head: 0, left: 3.5, right: -2.5, bendL: 12, bendR: 12, out: 0, near: 1.5, kneeN: 0, far: -11, kneeF: 17, fist: 0, hip: 0 };
const TAKEN = [
  [0, REST],
  [0.14, { lean: -17, twist: 15, head: 15, left: -30, right: -44, bendL: 42, bendR: 52, out: 16, near: -9, kneeN: 15, far: 8, kneeF: 15, fist: 0.35, hip: 5 }],
  [0.32, { lean: -12, twist: 11, head: -9, left: -18, right: -26, bendL: 44, bendR: 50, out: 13, near: -12, kneeN: 24, far: 10, kneeF: 19, fist: 0.6, hip: 4 }],
  [0.58, { lean: 7, twist: 4, head: 5, left: 2, right: -7, bendL: 30, bendR: 34, out: 6, near: -9, kneeN: 20, far: 2, kneeF: 23, fist: 0.5, hip: 1 }],
  [1, REST],
];
const between = (keys, t) => { let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= t) i += 1; const [a, from] = keys[i], [b, to] = keys[i + 1], q = Math.min(1, Math.max(0, (t - a) / (b - a))), k = i === 0 ? 1 - (1 - q) ** 2.2 : q * q * (3 - 2 * q); return Object.fromEntries(Object.keys(from).map((n) => [n, from[n] + (to[n] - from[n]) * k])); };
/** A move that is done once begins and ends exactly in the stand; `from` and `back`: shares of its time to leave it and to come home. */
const homed = (pose, from, back) => (t) => { const own = OURS.idle.pose(0), x = Math.min(1, t / from, (1 - t) / back), away = x * x * (3 - 2 * x), mix = (a, b) => { const s = a.reduce((d, v, i) => d + v * b[i], 0) < 0 ? -1 : 1, q = a.map((v, i) => v * (1 - away) + b[i] * s * away), l = Math.hypot(...q); return q.map((v) => v / l); }; return Object.fromEntries(Object.entries(pose(t)).map(([b, q]) => [b, mix(own[b] || [0, 0, 0, 1], q)])); };
const hit = { seconds: 0.84, frames: 32, pose(t) {
  const k = between(TAKEN, t), own = OURS.idle.pose(0), out = { ...own };
  arms(out, k.left, k.right, 0);
  for (const [side, s, bend] of [["l", 1, k.bendL], ["r", -1, k.bendR]]) { out[`upperarm_${side}`] = mul(out[`upperarm_${side}`], turn(0, 0, s * k.out)); out[`forearm_${side}`] = mul(turn(-bend, 0, 0), turn(0, 0, s * 5)); close(out, side, s, k.fist); }
  out.hips = mul(turn(k.lean * 0.25, k.hip, 0), own.hips); out.spine = mul(turn(k.lean * 0.35, k.twist * 0.35, 0), own.spine); out.chest = mul(turn(k.lean * 0.4, k.twist * 0.65, 0), own.chest);
  out.neck = mul(turn(k.head * 0.5, -k.twist * 0.4, 0), own.neck); out.head = mul(turn(k.head * 0.5, -k.twist * 0.5, 0), own.head);
  // One foot goes back and catches him; both soles stay flat.
  for (const [side, thigh, shin] of [["l", k.near, k.kneeN], ["r", k.far, k.kneeF]]) legs(out, side, thigh - k.lean * 0.25, shin, 3.2, -k.hip);
  return out;
} };

/** name: { seconds, frames, loop, pose(t) -> { bone: quaternion } }. */
export const MOVES = { stand: { ...OURS.idle, loop: true }, walk: { ...OURS.walk, loop: true }, strike: { ...OURS.strike, frames: 42, pose: homed(OURS.strike.pose, 0.12, 0.25), loop: false }, hit: { ...hit, pose: homed(hit.pose, 0.08, 0.3), loop: false } };

/** The moves of one person: [{ name, loop, times, tracks: [{ bone, path, values }], speed }]. Names of moves that go round end in "-loop": Godot reads it.
 *  chains: cloth of skeleton.mjs that swings; armsOut: degrees the arms stand off a wide coat; radius: how thick the legs are under the cloth. */
export function movesFor(frame, { bones = bonesOf(frame), chains = [], armsOut = 0, names = Object.keys(MOVES), radius } = {}) {
  const body = bones.slice(0, 37), off = (pose) => { if (!armsOut) return pose; const out = { ...pose }; for (const [side, s] of [["l", 1], ["r", -1]]) out[`upperarm_${side}`] = mul(pose[`upperarm_${side}`], turn(0, 0, s * armsOut)); return out; };
  const table = Object.fromEntries(Object.entries(MOVES).map(([n, m]) => [n, { ...m, pose: (t) => off(m.pose(t)) }]));
  const made = movesOf(body, { measure: { foot: frame.foot, joints: frame.joints } }, ["stand", ...names.filter((n) => n !== "stand")], table);
  let rest = null;
  const all = made.map((m) => { const { loop, seconds } = MOVES[m.name], speed = m.name === "walk" ? pace(m, body, frame) : 0, move = { ...m, seconds, loop, speed, name: loop ? `${m.name}-loop` : m.name }; if (!chains.length) return move; const swung = swing(move, { bones, chains, frame, speed, rest, radius }); rest ||= swung.start; return { ...move, tracks: [...move.tracks, ...swung.tracks] }; });
  return all.filter((m) => names.includes(m.name.replace("-loop", "")));
}

/** Metres a second the walk covers: how fast the foot goes back while its sole lies flat on the ground. */
function pace(move, bones, frame) {
  const worlds = move.times.map((_, i) => worldAt(bones, move, i));
  let way = 0, time = 0;
  for (const side of ["l", "r"]) { const flat = worlds.map((w) => carries(w, side, frame)); for (let i = 1; i < worlds.length; i += 1) if (flat[i] && flat[i - 1]) { way += worlds[i - 1].get(`foot_${side}`).at[2] - worlds[i].get(`foot_${side}`).at[2]; time += move.times[i] - move.times[i - 1]; } }
  return time ? way / time : 0;
}
