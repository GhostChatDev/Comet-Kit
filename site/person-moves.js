// Idle, walk and strike for any person of the kit. Every move is worked out from the bones it is
// given, so long legs take long steps. Numbers of the walk: about 113 steps a minute, a stride of
// 1.34 leg lengths, 3 degrees of lean, a foot 62 of 100 parts of the time on the ground.
import { solve, add, sub, rotate, turn } from "./person-pose.js";
import { measure, armsOut } from "./person-arms.js";

const { sin, cos, PI, max, min, hypot, round } = Math;
const TAU = 2 * PI, STANCE = 0.62;
const ease = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** What of the body a move has to know. */
export function rigOf({ bones, joints, parents, meshes }) {
  const at = (n) => joints[bones.indexOf(n)], leg = hypot(...sub(at("shin_l"), at("thigh_l"))) + hypot(...sub(at("foot_l"), at("shin_l")));
  const heel = [at("foot_l")[0], 0, at("foot_l")[2] - 0.055], ball = [at("toe_l")[0], 0, at("toe_l")[2]];
  return { bones, joints, parents, room: meshes && measure({ meshes, bones, joints }), at, leg, ankle: at("foot_l"), heel, ball };
}
const flip = (p, s) => [s === "l" ? p[0] : -p[0], p[1], p[2]];
/** A foot whose sole tips by `pitch` degrees round its heel or its ball, moved by `by`. */
function footOn(rig, s, pitch, by = [0, 0, 0], yaw = 0) {
  const pivot = pitch < 0 ? rig.heel : rig.ball, q = turn([1, 0, 0], pitch), p = add(add(pivot, rotate(q, sub(rig.ankle, pivot))), [0, 0, 0]), c = flip(rig.ankle, s);
  const spun = rotate(turn([0, 1, 0], yaw), sub(flip(p, s), [c[0], 0, c[2]]));
  return { at: add(add([c[0], 0, c[2]], spun), by), pitch, yaw, toe: pitch > 0 ? -pitch : 0 };
}

function walkFoot(rig, s, phase, stride, narrow) {
  const inward = [s === "l" ? -narrow : narrow, 0, 0];
  const onGround = (p) => footOn(rig, s, p < 0.1 ? -19 * (1 - ease(0, 0.1, p)) : 54 * ease(0.33, STANCE + 0.02, p) ** 1.25, add(inward, [0, 0, stride * (STANCE / 2 - p) - 0.01]));
  if (phase < STANCE) return onGround(phase);
  // The swing: leaves and lands with the speed the ground gives it, so nothing snaps.
  const u = (phase - STANCE) / (1 - STANCE), a = onGround(STANCE), b = onGround(0), e = 0.004, long = 1 - STANCE;
  b.at = add(b.at, [0, 0, 0]);
  const va = sub(a.at, onGround(STANCE - e).at).map((v) => (v / e) * long), vb = sub(onGround(e).at, b.at).map((v) => (v / e) * long);
  const h = [2 * u ** 3 - 3 * u * u + 1, u ** 3 - 2 * u * u + u, 3 * u * u - 2 * u ** 3, u ** 3 - u * u];
  const at = a.at.map((v, k) => v * h[0] + va[k] * h[1] + b.at[k] * h[2] + vb[k] * h[3]);
  at[1] = max(rig.ankle[1] + 0.012, at[1]) + 0.022 * sin(PI * u) ** 2 + 0.011 * ease(0, 0.13, u) * (1 - ease(0.8, 1, u)); // off the floor at once: no dragging toe
  const pitch = a.pitch + (b.pitch - a.pitch) * ease(0.02, 0.86, u);
  return { at, pitch, yaw: 0, toe: -a.pitch * (1 - ease(0, 0.45, u)) };
}

function walk(rig, p, seconds) {
  const stride = 1.34 * rig.leg, wave = (d) => cos(TAU * (p - d)), narrow = rig.ankle[0] * 0.42, out = max(14, (hang(rig).l + hang(rig).r) / 2);
  const arm = (s) => { const d = s === "l" ? 0 : 0.5, w = (late) => cos(TAU * (p - d - late)); return { swing: 1 - 21 * w(0.02), out, turn: 26, elbow: 19 - 9 * w(0.09), wrist: 6 - 7 * w(0.15), curl: 26, roll: 10 }; };
  return {
    seconds, stride,
    hips: [0.017 * wave(STANCE / 2), 0.014 * cos(2 * TAU * (p - STANCE / 2)), 0.006 * cos(2 * TAU * (p - 0.1))],
    hipTurn: [3, -6 * wave(0), -3 * wave(STANCE / 2)], spine: [0.5, 5 * wave(0.01), 2 * wave(STANCE / 2)], chest: [1 + 0.8 * cos(2 * TAU * (p - 0.05)), 6 * wave(0.03), 1.4 * wave(STANCE / 2)],
    neck: [-2, -2.5 * wave(0.04), -0.2 * wave(STANCE / 2)], head: [-1.5 - 0.8 * cos(2 * TAU * (p - 0.08)), -2.5 * wave(0.04), -0.2 * wave(STANCE / 2)],
    arm_l: arm("l"), arm_r: arm("r"), foot_l: walkFoot(rig, "l", p, stride, narrow), foot_r: walkFoot(rig, "r", (p + 0.5) % 1, stride, narrow),
    tail: [6 + 5 * cos(2 * TAU * (p - 0.18)), 6 * cos(2 * TAU * (p - 0.27)), 6 * wave(0.4)],
  };
}

/** Where the feet stand: under the hips, not where the free body's stiff pose has them. The left one
 * bears her, the right one rests a little in front and to the side; `push` lifts its heel. */
function stance(rig, push = 0) {
  const hip = rig.at("thigh_l")[0], inward = (share) => hip * share - rig.ankle[0];
  return { foot_l: footOn(rig, "l", 0, [inward(0.8), 0, -0.025], 7), foot_r: footOn(rig, "r", push, [-inward(1.2), 0, 0.055], -20) };
}
/** With the feet so much nearer the hips are higher: as high as the leg that bears her reaches, all but straight. */
function risen(rig, foot, aside) {
  const hip = rig.at("thigh_l"), far = [hip[0] + aside - foot.at[0], hip[2] - foot.at[2]];
  return Math.sqrt((rig.leg * 0.9965) ** 2 - far[0] ** 2 - far[1] ** 2) - (hip[1] - foot.at[1]);
}

/** How far out her arms hang on this body, in these clothes: worked out once, for standing. */
const hang = (rig) => (rig.hang ||= armsOut(rig, (out) => idle(rig, 0, { l: out, r: out }), 8));
function idle(rig, p, arms = hang(rig)) {
  const a = TAU * p, breath = sin(2 * a), sway = sin(a), look = sin(a - 0.7);
  const arm = (s) => { const d = s === "l" ? 0 : 0.5; return { swing: -2 + 1.4 * sin(2 * a - 0.5 + d), out: arms[s] + 0.9 * (1 + sin(2 * a - 0.4)), turn: 34, elbow: 13 + 2.2 * sin(2 * a - 0.9 + d), wrist: 7 + 2 * sin(2 * a - 1.4 + d), curl: 24 + 2 * sin(a - 1.2 + d), roll: 12 }; };
  // The weight rests on the left leg, and moves over and back a little.
  const feet = stance(rig), up = risen(rig, feet.foot_l, 0.03);
  return {
    hips: [0.03 + 0.007 * sway, up - 0.004 - 0.0025 * breath, 0], hipTurn: [0.5, 4 + sway, -4 - 0.7 * sway], spine: [0.5 - 0.5 * breath, -2, 3.2 + 0.5 * sway], chest: [-1.5 - 1.5 * breath, -2, 2.4],
    neck: [2 + 0.6 * breath, -2 + 2.4 * look, -0.8], head: [-1 + 0.8 * sin(2 * a - 0.8), -2 + 4 * look, -1 + 0.8 * sin(a + 0.5)],
    arm_l: arm("l"), arm_r: arm("r"), ...feet, tail: [2 + 1.4 * sin(2 * a - 1.1), 1.8 * sin(2 * a - 1.7), 1.6 * sin(a - 1.2)],
  };
}

// The strike: one long step and a straight punch. Steps of 1/60 second, as in the table of a heavy
// blow: ready 14, strike 4, follow 6, recover 20, and the blow lands in its first strike step.
export const STRIKE = { ready: 14, strike: 4, follow: 6, recover: 24 };
function strikeKeys(rig) {
  const start = idle(rig, 0), stand = rig.leg;
  const mk = (h, turns, l, r, left, right, tail) => ({ hips: h, hipTurn: turns[0], spine: turns[1], chest: turns[2], neck: turns[3], head: turns[4], arm_l: { roll: 12, ...l }, arm_r: { roll: 12, ...r }, foot_l: left, foot_r: right, tail });
  const wide = [-0.075, 0, -0.17], fwd = 0.27 * (stand / 0.8), rightFoot = stance(rig).foot_r;
  const left0 = footOn(rig, "l", -6, [0.01, 0.075, 0.1], 4), left1 = footOn(rig, "l", 0, [0.02, 0, fwd], 4), pushed = stance(rig, 24).foot_r;
  void wide;
  const wind = mk([-0.03, -0.075, -0.055], [[4, -26, 2], [4, -12, 0], [2, -14, 3], [-3, 22, 0], [-4, 26, 0]], { swing: 58, out: 14, turn: 46, elbow: 88, wrist: 0, curl: 62 }, { swing: -42, out: 26, turn: 10, elbow: 112, wrist: 4, curl: 72 }, left0, rightFoot, [-8, -10, 8]);
  const hit = mk([0.015, -0.1, 0.17], [[8, 24, 0], [6, 16, 0], [6, 20, -2], [-8, -26, 0], [-8, -28, 0]], { swing: -18, out: 24, turn: 20, elbow: 104, wrist: 0, curl: 66 }, { swing: 86, out: -7, turn: 4, elbow: 6, wrist: 0, curl: 78 }, left1, pushed, [16, 14, -10]);
  const end = mk([0.02, -0.112, 0.2], [[10, 32, 0], [8, 18, 0], [7, 24, -3], [-10, -30, 0], [-8, -34, 0]], { swing: -28, out: 26, turn: 20, elbow: 96, wrist: 6, curl: 60 }, { swing: 80, out: -11, turn: 8, elbow: 16, wrist: 14, curl: 74 }, left1, pushed, [26, 24, -16]);
  const back = mk([0.0, -0.05, 0.07], [[4, 8, 0], [3, 4, 0], [1, 4, 0], [-3, -7, 0], [-3, -8, 0]], { swing: 16, out: 14, turn: 26, elbow: 52, wrist: 4, curl: 40 }, { swing: 24, out: 8, turn: 20, elbow: 58, wrist: 12, curl: 44 }, footOn(rig, "l", -4, [0.01, 0.04, fwd * 0.42], 6), rightFoot, [-6, -10, 6]);
  const { ready, strike, follow, recover } = STRIKE, a = ready, b = a + 1, c = a + strike + follow, d = c + recover * 0.55, e = c + recover;
  return { keys: [[0, start], [a * 0.72, wind], [a, wind], [b, hit], [c, end], [d, back], [e, start]], long: e };
}
const blend = (a, b, t) => {
  if (Array.isArray(a)) return a.map((v, i) => v + ((b?.[i] ?? 0) - v) * t);
  if (typeof a === "number") return a + ((b ?? 0) - a) * t;
  return Object.fromEntries(Object.keys(a).map((k) => [k, blend(a[k], b[k], t)]));
};
function strikeAt(table, frame) {
  const read = (f) => { let i = 0; while (i + 2 < table.keys.length && f >= table.keys[i + 1][0]) i += 1; const [t0, a] = table.keys[i], [t1, b] = table.keys[i + 1], u = min(1, max(0, (f - t0) / (t1 - t0))); return blend(a, b, i === 4 || i === 5 || i === 0 ? ease(0, 1, u) : u * (2 - u)); };
  const now = read(frame), late = read(max(0, frame - 2)), later = read(max(0, frame - 4));
  // What hangs comes later: the free hand, the hair.
  now.arm_l = { ...now.arm_l, wrist: late.arm_l.wrist, curl: late.arm_l.curl }; now.tail = later.tail;
  return now;
}

/** How far the hips sink at each moment so that both legs reach the ground, as one smooth curve. */
function settle(rig, poses, loop, most = 0.99) {
  const need = poses.map((q) => {
    let low = 0;
    for (let n = 0; n < 180 && max(...solve(rig, { ...q, hips: add(q.hips, [0, -low, 0]) }).stretch) > most; n += 1) low += 0.001;
    return low;
  });
  // The highest need near by, then its mean: never less than what a moment needs, and no jerk.
  const n = need.length - 1, w = 4, at = (list, j) => list[loop ? ((j % n) + n) % n : min(n, max(0, j))], near = (list, j, f) => f(Array.from({ length: 2 * w + 1 }, (_, d) => at(list, j + d - w)));
  const wide = need.map((_, j) => near(need, j, (l) => max(...l)));
  return wide.map((_, j) => near(wide, j, (l) => l.reduce((a, b) => a + b, 0) / l.length));
}

export const MOVES = ["idle", "walk", "strike"];
/** Where the floor dots sit (metres): by the whole distance walked, so a new loop never makes them jump. */
export const floorShift = (clock, seconds, stride, gap = 0.4) => (stride ? -(((((clock / seconds) * stride) % gap) + gap) % gap) : 0);
/** A move as frames: { name, seconds, loop, stride, frames: [solved] }, the last frame closing the loop. */
export function moveOf(rig, name) {
  const seconds = name === "idle" ? 5 : name === "walk" ? round(1.06 * Math.sqrt(rig.leg / 0.8) * 30) / 30 : 0, table = name === "strike" ? strikeKeys(rig) : null;
  const long = table ? table.long / 60 : seconds, rate = name === "idle" ? 12 : name === "walk" ? 30 : 60, count = round(long * rate);
  const poses = Array.from({ length: count + 1 }, (_, i) => (table ? strikeAt(table, i) : name === "idle" ? idle(rig, (i % count) / count) : walk(rig, (i % count) / count, long)));
  const low = settle(rig, poses, !table, name === "idle" ? 0.9985 : 0.99); // who stands still may stand on a straight leg
  return { name, seconds: long, loop: !table, stride: poses[0].stride || 0, frames: poses.map((q, i) => solve(rig, { ...q, hips: add(q.hips, [0, -low[i], 0]) })) };
}
