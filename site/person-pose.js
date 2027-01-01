// From a pose in plain words (hips, knees by way of the feet, how far an arm swings) to the turn
// of every bone. Feet are planted by solving the leg; arms are turned joint by joint.
const { sin, cos, acos, sqrt, max, min, PI, hypot } = Math;
export const RAD = PI / 180;

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };

export const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const back = (q) => [-q[0], -q[1], -q[2], q[3]];
export const turn = (axis, deg) => { const s = sin((deg * RAD) / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, cos((deg * RAD) / 2)]; };
export const rotate = (q, v) => { const t = cross(q, v).map((x) => 2 * x), u = cross(q, t); return [v[0] + q[3] * t[0] + u[0], v[1] + q[3] * t[1] + u[1], v[2] + q[3] * t[2] + u[2]]; };
/** Yaw to the left, then pitch forward, then roll to the left side; degrees. */
const euler = ([pitch = 0, yaw = 0, roll = 0] = []) => mul(turn([0, 1, 0], yaw), mul(turn([1, 0, 0], pitch), turn([0, 0, 1], -roll)));

function fromAxes(x, y, z) {
  const m = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]], t = m[0] + m[4] + m[8];
  if (t > 0) { const s = sqrt(t + 1) * 2; return [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4]; }
  if (m[0] > m[4] && m[0] > m[8]) { const s = sqrt(1 + m[0] - m[4] - m[8]) * 2; return [s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; }
  if (m[4] > m[8]) { const s = sqrt(1 + m[4] - m[0] - m[8]) * 2; return [(m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; }
  const s = sqrt(1 + m[8] - m[0] - m[4]) * 2;
  return [(m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4, (m[3] - m[1]) / s];
}
/** The turn that brings a bone lying along `a` with its front to `f` onto `b` with its front to `g`. */
function aim(a, f, b, g) {
  const axes = (d, h) => { const y = unit(d), z = unit(sub(h, y.map((v) => v * dot(h, y)))); return [cross(y, z), y, z]; };
  return mul(fromAxes(...axes(b, g)), back(fromAxes(...axes(a, f))));
}

// How far joints may go, in degrees: nobody's elbow or knee bends backwards.
export const LIMITS = { elbow: [2, 145], knee: [1, 140], wrist: [-55, 60], swing: [-55, 130], out: [-12, 100], neck: [-40, 40] };
const hold = (v, [lo, hi]) => min(hi, max(lo, v));

/** pose: { hips:[x,y,z], hipTurn, spine, chest, neck, head: [pitch,yaw,roll], arm_l/r: { swing, out, turn, elbow, wrist, curl }, foot_l/r: { at (ankle), pitch, yaw, toe }, tail:[a,b] } */
export function solve(rig, pose) {
  const { bones, joints, parents } = rig, id = (n) => bones.indexOf(n), rest = (n) => joints[id(n)];
  const local = bones.map(() => [0, 0, 0, 1]), world = bones.map(() => [0, 0, 0, 1]), at = joints.map((p) => [...p]), stretch = [];
  const place = (n, q, inWorld = false) => {
    const i = id(n), p = parents[i], up = p < 0 ? [0, 0, 0, 1] : world[p];
    local[i] = inWorld ? mul(back(up), q) : q;
    world[i] = inWorld ? q : mul(up, q);
    at[i] = p < 0 ? add(rest(n), pose.hips) : add(at[p], rotate(up, sub(joints[i], joints[p])));
  };
  place("hips", euler(pose.hipTurn)); place("spine", euler(pose.spine)); place("chest", euler(pose.chest));
  place("neck", euler(pose.neck)); place("head", euler(pose.head));
  place("tail1", euler([pose.tail?.[0] || 0, 0, pose.tail?.[2] || 0])); place("tail2", euler([pose.tail?.[1] || 0, 0, pose.tail?.[2] || 0]));
  for (const s of ["l", "r"]) {
    const side = s === "l" ? 1 : -1, a = pose[`arm_${s}`], f = pose[`foot_${s}`];
    // Arm: `swing` forward, `out` from the side; `turn` rolls the crook of the elbow inwards.
    const upper = unit(sub(rest(`forearm_${s}`), rest(`upperarm_${s}`))), sw = hold(a.swing, LIMITS.swing) * RAD, out = hold(a.out, LIMITS.out) * RAD;
    const dir = [side * sin(out), -cos(out) * cos(sw), cos(out) * sin(sw)], front0 = unit([0, sin(sw), cos(sw)]);
    const front = rotate(turn(dir, side * (a.turn || 0)), front0), q = aim(upper, [0, 0, 1], dir, front);
    place(`upperarm_${s}`, q);
    const hinge = unit(cross(upper, [0, 0, 1])), fore = unit(sub(rest(`hand_${s}`), rest(`forearm_${s}`)));
    // A body that stands with a bent elbow is straightened first, so `elbow` means the true bend.
    place(`forearm_${s}`, mul(turn(hinge, hold(a.elbow, LIMITS.elbow)), aim(fore, [0, 0, 1], upper, [0, 0, 1])));
    const palm = unit(cross([0, 0, side], fore)); // out of the back of the hand
    place(`hand_${s}`, mul(turn([0, 0, side], -hold(a.wrist || 0, LIMITS.wrist)), turn(fore, side * (a.roll || 0))));
    ["index", "middle", "ring", "little"].forEach((n, k) => { const c = (a.curl ?? 18) * (0.88 + 0.08 * k); place(`${n}_${s}`, turn([0, 0, -side], c)); place(`${n}2_${s}`, turn([0, 0, -side], Math.min(105, c * 1.25))); });
    // In a fist the thumb folds over the fingers instead of standing up.
    const shut = Math.min(1, Math.max(0, ((a.curl ?? 18) - 18) / 60)), t0 = unit(sub(rest(`thumb2_${s}`), rest(`thumb_${s}`))), over = unit(add(add(fore.map((v) => v * 0.62), [0, 0, 1], -0.42), palm, -0.66)), over1 = unit(cross(t0, over)), wide = acos(max(-1, min(1, dot(t0, over)))) / RAD;
    place(`thumb_${s}`, turn(over1, 6 + shut * (wide - 6))); place(`thumb2_${s}`, turn(over1, 8 + 42 * shut));
    // Leg: from the hip to where the ankle has to be, the knee to the front.
    const H = rest(`thigh_${s}`), K = rest(`shin_${s}`), A = rest(`foot_${s}`), l1 = hypot(...sub(K, H)), l2 = hypot(...sub(A, K)), hip = add(at[0], rotate(world[0], sub(H, joints[0])));
    const reach = sub(f.at, hip), far = hypot(...reach), d = min(far, (l1 + l2) * 0.9995), way = unit(reach), yaw = (f.yaw || 0) * RAD;
    stretch.push(far / (l1 + l2));
    const pole = [sin(yaw * 0.7) + side * 0.04, 0, cos(yaw * 0.7)], fore1 = unit(sub(pole, way.map((v) => v * dot(pole, way)))), bend = acos(max(-1, min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
    const knee = add(add(hip, way, l1 * cos(bend)), fore1, l1 * sin(bend)), ankle = add(hip, way, d);
    place(`thigh_${s}`, aim(sub(K, H), [0, 0, 1], sub(knee, hip), pole), true);
    place(`shin_${s}`, aim(sub(A, K), [0, 0, 1], sub(ankle, knee), pole), true);
    place(`foot_${s}`, mul(turn([0, 1, 0], f.yaw || 0), turn([1, 0, 0], f.pitch || 0)), true);
    place(`toe_${s}`, turn([1, 0, 0], f.toe || 0));
  }
  return { local, world, at, stretch, hips: pose.hips };
}

/** Where a point that rests at `p` on a bone lies in a solved pose. */
export const carried = (rig, solved, bone, p) => { const i = rig.bones.indexOf(bone); return add(solved.at[i], rotate(solved.world[i], sub(p, rig.joints[i]))); };
