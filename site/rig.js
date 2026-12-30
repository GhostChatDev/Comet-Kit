// The joints of a block hero and its three moves. Pure: a drawn recipe in, angles out.
// The game's directions: x right, y up, z front. "Forward" angles swing a limb to the front.
import { walkPose } from "./character-joints.js";

export const MOVES = [{ id: "idle", label: "Idle", seconds: 2.4, frames: 12 }, { id: "walk", label: "Walk", seconds: 0.8, frames: 8 },
  { id: "strike", label: "Strike", seconds: 1, frames: 20 }];
const HEAD = ["head", "eye_l", "eye_r", "mouth", "helm", "crest", "brim", "hat_top", "hair_top", "hair", "antenna", "tip"];
const HELD = ["staff", "orb", "sword", "shield", "tool"];

/** { joints: [{ name, parent, pivot: [x, y, z] }], of: { part name: joint }, soles, carries, bow, staff } */
export function rigOf(drawn) {
  const spread = (name) => {
    const own = drawn.parts.filter((p) => p.name === name);
    if (!own.length) return null;
    const min = [0, 1, 2].map((i) => Math.min(...own.map((p) => p.at[i]))), max = [0, 1, 2].map((i) => Math.max(...own.map((p) => p.at[i] + p.size[i])));
    return { min, max, mid: min.map((v, i) => (v + max[i]) / 2) };
  };
  const names = [...new Set(drawn.parts.map((p) => p.name))];
  const trunk = names.filter((n) => /^(torso|chest_|hips_)/.test(n)).map(spread);
  const cx = (Math.min(...trunk.map((b) => b.min[0])) + Math.max(...trunk.map((b) => b.max[0]))) / 2;
  const hips = (spread("hips_l") || spread("torso")).max[2];
  const hipsAt = spread("leg_l").max[2], top = Math.max(...trunk.map((b) => b.max[2]));
  const depth = trunk[0].mid[1];
  const joint = (name, parent, x, z, y = depth) => ({ name, parent, pivot: [x, z, y] });
  const joints = [joint("root", null, cx, 0), joint("hips", "root", cx, hipsAt), joint("chest", "hips", cx, Math.min(hips, top)), joint("head", "chest", cx, top)];
  for (const s of ["l", "r"]) {
    const arm = spread(`arm_${s}`), fore = spread(`fore_${s}`), hand = spread(`hand_${s}`), shin = spread(`shin_${s}`), boot = spread(`boot_${s}`);
    const x = (box) => box?.mid[0] ?? cx;
    joints.push(joint(`arm_${s}`, "chest", x(fore), top - 3), joint(`fore_${s}`, `arm_${s}`, x(fore), fore?.max[2] ?? arm?.min[2] ?? top - 8),
      joint(`hand_${s}`, `fore_${s}`, x(fore), hand?.max[2] ?? top - 14),
      joint(`leg_${s}`, "root", x(shin), hipsAt), joint(`shin_${s}`, `leg_${s}`, x(shin), shin?.max[2] ?? 9), joint(`boot_${s}`, `shin_${s}`, x(shin), boot?.max[2] ?? 5));
  }
  const of = Object.fromEntries(names.map((name) => {
    if (/^(arm|fore|hand|leg|shin|boot)_[lr]$/.test(name)) return [name, name];
    if (HELD.includes(name)) return [name, spread(name).mid[0] < cx ? "hand_l" : "hand_r"];
    return [name, HEAD.includes(name) ? "head" : /^(hips_|belt$)/.test(name) ? "hips" : "chest"];
  }));
  // The corners under each boot (what stands on the ground), and the sides whose hand carries something.
  const soles = Object.fromEntries(["l", "r"].map((s) => [s, drawn.parts.filter((p) => p.name === `boot_${s}`)
    .flatMap((p) => [0, 1, 2, 3].map((n) => [p.at[0] + (n & 1) * p.size[0], p.at[2], p.at[1] + (n >> 1) * p.size[1]]))]));
  const carries = ["l", "r"].filter((s) => names.some((n) => HELD.includes(n) && of[n] === `hand_${s}`));
  return { joints, of, soles, carries, bow: of.tool === "hand_l", staff: of.staff === "hand_l" };
}

// Angles at one of the eight steps of the walk the sprite heroes already take: its stride, lift and
// bend, swung further, because short chunky legs need big steps to read.
function step(i) {
  const pose = walkPose(i), out = { root: { dy: (pose.bob - 1) * 1.2 }, chest: { ry: pose.twist * 7 }, head: { ry: -pose.twist * 5 } };
  for (const [s, side] of [["l", "left"], ["r", "right"]]) {
    const { leg, arm } = pose[side];
    const swing = (leg.ankle[0] / 3) * 30, knee = -leg.bend * 0.6;
    Object.assign(out, {
      [`leg_${s}`]: { fwd: swing }, [`shin_${s}`]: { fwd: knee }, [`boot_${s}`]: { fwd: -(swing + knee) * 0.75 },
      [`arm_${s}`]: { fwd: (arm.wrist[0] / 3) * 28 }, [`fore_${s}`]: { fwd: arm.bend * 0.6 },
    });
  }
  out.chest.fwd = -5; // the body leans into the walk, the head looks ahead
  out.head.fwd = 3;
  return out;
}

// The arm with something in it swings half as far, a little bent, and the hand keeps it upright.
function carry(pose, sides) {
  for (const s of sides) {
    const arm = pose[`arm_${s}`].fwd * 0.4 + 6, fore = 18;
    Object.assign(pose, { [`arm_${s}`]: { fwd: arm }, [`fore_${s}`]: { fwd: fore }, [`hand_${s}`]: { fwd: -(arm + fore) } });
  }
  return pose;
}

// Keys of a strike: [moment, { joint: angles }, how to arrive]. Wind up, fast blow, hold, settle.
function strikeKeys({ bow, staff }) {
  if (bow) { // raise the bow, draw, loose
    const aim = { chest: { ry: 20 }, head: { ry: -20 }, arm_l: { fwd: 85 }, hand_l: { fwd: -85 }, arm_r: { fwd: 80, rz: -10 }, fore_r: { fwd: 30 } };
    const drawn = { ...aim, arm_r: { fwd: 25, rz: -25 }, fore_r: { fwd: 100 } };
    return [[0, {}], [0.3, aim, "out"], [0.55, drawn, "soft"], [0.7, drawn], [0.75, aim, "in"], [1, {}, "soft"]];
  }
  const step_ = { leg_l: { fwd: 22 }, shin_l: { fwd: -12 }, leg_r: { fwd: -18 } };
  if (staff) { // lift the staff, then drive its head forward
    return [[0, {}], [0.35, { chest: { ry: -18 }, arm_l: { fwd: 45 }, fore_l: { fwd: 70 }, hand_l: { fwd: -95 }, arm_r: { fwd: -20 } }, "out"],
      [0.55, { ...step_, chest: { ry: 14, fwd: -10 }, arm_l: { fwd: 85 }, fore_l: { fwd: 5 }, hand_l: { fwd: -45 }, arm_r: { fwd: -35 } }, "in"], [0.75, { chest: { fwd: -6 }, arm_l: { fwd: 70 }, hand_l: { fwd: -40 } }, "soft"], [1, {}, "soft"]];
  }
  const raised = { chest: { ry: 22, fwd: 8 }, head: { ry: -16 }, arm_r: { fwd: 165, rz: -8 }, fore_r: { fwd: 20 }, hand_r: { fwd: -135 }, arm_l: { fwd: 30, rz: 12 } };
  const hit = { ...step_, chest: { ry: -24, fwd: -14 }, head: { ry: 18, fwd: 8 }, arm_r: { fwd: 70 }, fore_r: { fwd: 8 }, hand_r: { fwd: -170 }, arm_l: { fwd: -30, rz: 14 } };
  return [[0, {}], [0.35, raised, "out"], [0.45, raised], [0.55, hit, "in"], [0.75, hit], [1, {}, "soft"]];
}

const mix = (a, b, k) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((joint) => {
  const from = a[joint] || {}, to = b[joint] || {};
  return [joint, Object.fromEntries([...new Set([...Object.keys(from), ...Object.keys(to)])].map((key) => [key, (from[key] || 0) * (1 - k) + (to[key] || 0) * k]))];
}));

const EASE = { in: (k) => k * k, out: (k) => k * (2 - k), soft: (k) => k * k * (3 - 2 * k) };
/** The pose between the keys at moment `t`, 0 to 1. */
export function between(keys, t) {
  const at = Math.min(1, Math.max(0, t)), found = keys.findIndex(([moment]) => moment > at), next = found < 0 ? keys.length - 1 : found;
  const [from, a] = keys[next - 1], [to, b, ease] = keys[next];
  return mix(a, b, (EASE[ease] || ((k) => k))((at - from) / (to - from)));
}
// The body leads and the head comes after: each is read a moment earlier or later.
export function led(keys, t) {
  const pose = between(keys, t);
  for (const [joint, by] of [["chest", 0.025], ["head", -0.035]]) {
    const own = between(keys, t > 0 ? t + by : 0)[joint];
    if (own) pose[joint] = own;
  }
  return pose;
}

/** { joint: { fwd, ry, rz, dy } } at moment `t` of a move, 0 to 1 (degrees and cells). */
export function poseAt(rig, move, t) {
  const now = t % 1;
  if (move === "walk") {
    const i = Math.floor(now * 8 + 1e-9);
    return carry(mix(step(i), step(i + 1), now * 8 - i), rig.carries);
  }
  if (move === "strike") return led(strikeKeys(rig), now);
  if (move !== "idle") return {};
  const breath = (1 - Math.cos(now * 2 * Math.PI)) / 2;
  return {
    chest: { dy: breath * 0.8 }, head: { fwd: breath * 3, ry: Math.sin(now * 2 * Math.PI) * 5 },
    arm_l: { rz: breath * 5, fwd: breath * 3 }, arm_r: { rz: -breath * 5, fwd: breath * 3 },
  };
}

// Turn about y, after swinging forward (about x), after leaning sideways (about z).
function matrix({ fwd = 0, ry = 0, rz = 0 }) {
  const [x, y, z] = [-fwd, ry, rz].map((d) => (d * Math.PI) / 180);
  const Rx = [[1, 0, 0], [0, Math.cos(x), -Math.sin(x)], [0, Math.sin(x), Math.cos(x)]];
  const Ry = [[Math.cos(y), 0, Math.sin(y)], [0, 1, 0], [-Math.sin(y), 0, Math.cos(y)]];
  const Rz = [[Math.cos(z), -Math.sin(z), 0], [Math.sin(z), Math.cos(z), 0], [0, 0, 1]];
  return times(Ry, times(Rx, Rz));
}
const times = (a, b) => a.map((row) => [0, 1, 2].map((c) => row[0] * b[0][c] + row[1] * b[1][c] + row[2] * b[2][c]));
const apply = (m, p) => m.map((row) => row[0] * p[0] + row[1] * p[1] + row[2] * p[2]);

/** A joint's own turn as a quaternion [x, y, z, w], for a game file. */
export function quaternionOf(angles) {
  const m = matrix(angles), w = Math.sqrt(Math.max(0, 1 + m[0][0] + m[1][1] + m[2][2])) / 2;
  if (w < 1e-4) { // a half turn: take it from the diagonal
    const v = [0, 1, 2].map((i) => Math.sqrt(Math.max(0, (m[i][i] + 1) / 2)));
    return [...v, 0];
  }
  return [(m[2][1] - m[1][2]) / (4 * w), (m[0][2] - m[2][0]) / (4 * w), (m[1][0] - m[0][1]) / (4 * w), w];
}

/** { joint: { m, t } }: a point p of that joint's parts is now at m * p + t. */
export function transformsOf(rig, pose) {
  const out = {};
  for (const { name, parent, pivot } of rig.joints) {
    const own = pose[name] || {}, up = parent ? out[parent] : { m: matrix({}), t: [0, 0, 0] };
    const local = matrix(own), back = apply(local, pivot);
    const shift = [pivot[0] - back[0], pivot[1] - back[1] + (own.dy || 0), pivot[2] - back[2]];
    const moved = apply(up.m, shift);
    out[name] = { m: times(up.m, local), t: moved.map((v, i) => v + up.t[i]) };
  }
  return out;
}
