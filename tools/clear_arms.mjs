// Moves made for a slim body put the arms of a stocky one inside its chest. This finds, for every picture of a
// move, the smallest extra turns of shoulder and elbow that bring the lower arm out again, alike from picture to picture.
import { transformsOf } from "../site/rig.js";
import { anglesOf, matrixIn, times } from "../site/turns.js";

const BODY = /^(torso|chest_|hips_|head$|leg_|shin_)/, ROOM = 0.5; // cells of air wanted beside the arm
const PRICE = { deep: 1, turn: 0.0004, elbow: 0.0002, jump: 0.0016 }; // what a cell of depth, a degree of change and a jerk cost
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The boxes of a hero in the game's directions, by the joint they hang on. */
export function boxesOf(drawn, rig) {
  return drawn.parts.map((p) => ({ name: p.name, joint: rig.of[p.name], min: [p.at[0], p.at[2], p.at[1]], size: [p.size[0], p.size[2], p.size[1]] }));
}
const dots = ({ joint, min, size }) => Array.from({ length: 27 }, (_, i) => ({ joint, p: [i % 3, Math.floor(i / 3) % 3, Math.floor(i / 9)].map((k, a) => min[a] + (size[a] * (k + 0.5)) / 3) }));

// The trunk, head and legs as they are in this pose: each box with its joint's turn, its middle and how far it reaches.
function bodyIn(rig, boxes, pose) {
  const all = transformsOf(rig, pose);
  return boxes.filter((b) => BODY.test(b.name)).map(({ joint, min, size }) => {
    const { m, t } = all[joint], half = size.map((n) => n / 2);
    return { m, half, mid: m.map((row, i) => dot(row, min.map((n, a) => n + half[a])) + t[i]), reach: (Math.hypot(...half) + ROOM) ** 2 };
  });
}

/** How deep the lower arm on side `s` is in the body in this pose: [middle of the squares, share of dots inside]. */
export function depthOf(rig, boxes, pose, s, body = bodyIn(rig, boxes, pose)) {
  const all = transformsOf(rig, pose), limb = boxes.filter((b) => b.name === `fore_${s}` || b.name === `hand_${s}`).flatMap((b) => (b.dots ||= dots(b)));
  let sum = 0, inside = 0;
  for (const { joint, p } of limb) {
    const { m: am, t: at } = all[joint], x = dot(am[0], p) + at[0], y = dot(am[1], p) + at[1], z = dot(am[2], p) + at[2];
    let deep = 0;
    for (const { m, half, mid, reach } of body) {
      const u = x - mid[0], v = y - mid[1], w = z - mid[2];
      if (u * u + v * v + w * w > reach) continue;
      let room = Infinity;
      for (let a = 0; a < 3; a += 1) room = Math.min(room, half[a] - Math.abs(m[0][a] * u + m[1][a] * v + m[2][a] * w));
      deep = Math.max(deep, room + ROOM);
    }
    sum += deep * deep;
    if (deep > 2 * ROOM) inside += 1;
  }
  return [sum / limb.length, inside / limb.length];
}

const named = ([fwd, ry, rz]) => ({ fwd, ry, rz });
// `more` = the turn of the whole arm in the chest's directions, and how much the elbow opens (below 0) or bends.
const withMore = (angles, f, s, [x, y, z, bend]) => ({
  [`arm_${s}`]: named(anglesOf(times(matrixIn([x, y, z]), matrixIn(angles[`arm_${s}`][f])))), [`fore_${s}`]: named(anglesOf(times(matrixIn(angles[`fore_${s}`][f]), matrixIn([bend, 0, 0])))),
});

/** The same `angles` = { joint: [[fwd, ry, rz], ...] } with the arms clear of these `bodies` = [{ rig, boxes }]. */
export function clearArms(angles, bodies, loop) {
  const frames = angles.chest.length, out = { ...angles };
  const poses = Array.from({ length: frames }, (_, f) => Object.fromEntries(Object.entries(angles).map(([joint, list]) => [joint, named(list[f])])));
  const still = poses.map((pose) => bodies.map(({ rig, boxes }) => bodyIn(rig, boxes, pose))); // the arms do not move it
  const arms = bodies.map(({ rig, boxes }) => ({ boxes, rig: { joints: rig.joints.filter((j) => !/leg|shin|boot|head/.test(j.name)) } }));
  for (const s of ["l", "r"]) {
    const more = Array.from({ length: frames }, () => [0, 0, 0, 0]);
    const cost = (f, v) => {
      const pose = { ...poses[f], ...withMore(angles, f, s, v) }, deep = Math.max(...arms.map(({ rig, boxes }, n) => depthOf(rig, boxes, pose, s, still[f][n])[0]));
      const beside = [f - 1, f + 1].map((n) => more[loop ? (n + frames - 1) % (frames - 1) : n]).filter(Boolean);
      return PRICE.deep * deep + PRICE.turn * (v[0] ** 2 + v[1] ** 2 + v[2] ** 2) + PRICE.elbow * v[3] ** 2
        + beside.reduce((sum, near) => sum + near.reduce((q, n, i) => q + (n - v[i]) ** 2, 0), 0) * PRICE.jump;
    };
    for (const step of [45, 24, 24, 12, 12, 6, 6, 3, 3, 2]) for (let f = 0; f < frames; f += 1) {
      let best = cost(f, more[f]);
      for (let i = 0; i < 4; i += 1) for (const way of [step, -step]) {
        const tried = more[f].map((v, k) => (k === i ? v + way : v)), now = cost(f, tried);
        if (now < best) [best, more[f]] = [now, tried];
      }
    }
    if (loop) more[frames - 1] = more[0];
    const turned = more.map((v, f) => withMore(angles, f, s, v));
    for (const joint of [`arm_${s}`, `fore_${s}`]) out[joint] = turned.map((t) => [t[joint].fwd, t[joint].ry, t[joint].rz]);
  }
  return out;
}
