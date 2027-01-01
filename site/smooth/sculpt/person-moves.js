// Moves of a sculpted person as bone turns over time: made by formula, feet set on the ground.
const { sin, cos, PI, max, min } = Math;
const RAD = PI / 180;

const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const about = (k, degrees) => { const h = (degrees * RAD) / 2, q = [0, 0, 0, cos(h)]; q[k] = sin(h); return q; };
const spin = (q, v) => { const [x, y, z, w] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
/** Turn about z first (arms down), then y, then x (swing). */
const turn = (x = 0, y = 0, z = 0) => mul(about(0, x), mul(about(1, y), about(2, z)));
const wave = (t, late = 0) => sin((t + late) * 2 * PI);
/** A soft bump round `at` on a circle of length 1. */
const bump = (t, at, wide) => { let d = (((t - at) % 1) + 1.5) % 1 - 0.5; d /= wide; return Math.exp(-d * d); };

// How far the arms hang down from the rest pose, on both sides.
const HANG = 31;
/** One hand, from loose (0) to a fist (1): both joints of every finger bend, the thumb lies over them. */
const close = (out, side, s, fist) => {
  for (const [i, f] of ["index", "middle", "ring", "little"].entries()) {
    out[`${f}_${side}`] = turn(0, 0, -s * (11 + 3 * i + (69 - 3 * i) * fist));
    out[`${f}2_${side}`] = turn(0, 0, -s * (15 + 4 * i + (83 - 4 * i) * fist));
  }
  out[`thumb_${side}`] = turn(9 + 14 * fist, 0, -s * (12 + 26 * fist));
  out[`thumb2_${side}`] = turn(6 + 34 * fist, 0, -s * (6 + 30 * fist));
};
const arms = (out, left, right, bend = 10) => {
  for (const [side, s, swing] of [["l", 1, left], ["r", -1, right]]) {
    out[`upperarm_${side}`] = turn(swing, 0, -s * HANG);
    // The elbow bends forward more as the arm comes forward.
    out[`forearm_${side}`] = mul(turn(-(bend + max(0, -swing) * 0.55), 0, 0), turn(0, 0, s * 5));
    out[`hand_${side}`] = turn(0, 0, s * 5);
    close(out, side, s, 0);
  }
};

// The strike, drawn as key poses: [when, values]. Swings are in degrees, forward is minus.
const BLOW = [
  [0, { hip: 0, chest: 0, lean: 0, arm: -2.5, elbow: 12, off: 3.5, guard: 14, fist: 0, near: 1.5, bend: 0, far: -11, back: 17 }],
  [0.27, { hip: -16, chest: -26, lean: -3, arm: 38, elbow: 104, off: -34, guard: 96, fist: 1, near: -9, bend: 16, far: 7, back: 15 }],
  [0.43, { hip: 20, chest: 30, lean: 11, arm: -84, elbow: 7, off: 12, guard: 100, fist: 1, near: -30, bend: 33, far: 21, back: 9 }],
  [0.55, { hip: 18, chest: 27, lean: 10, arm: -80, elbow: 12, off: 10, guard: 98, fist: 1, near: -29, bend: 33, far: 20, back: 10 }],
];
BLOW.push([1, BLOW[0][1]]);
/** The drawn values at t: slow out of a pose and slow into the next; the blow itself goes quickly. */
const between = (keys, t) => {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] <= t) i += 1;
  const [a, from] = keys[i], [b, to] = keys[i + 1], q = min(1, max(0, (t - a) / (b - a))), k = i === 1 ? q ** 1.7 : q * q * (3 - 2 * q);
  return Object.fromEntries(Object.keys(from).map((n) => [n, from[n] + (to[n] - from[n]) * k]));
};

/** One leg with its sole flat on the ground; `tilt` is what the hips lean. */
const legs = (out, side, thigh, shin, tilt, way = 0) => { const roll = side === "l" ? 1.2 : -5; out[`thigh_${side}`] = mul(turn(0, way, 0), turn(thigh, 0, roll - tilt)); out[`shin_${side}`] = turn(shin); out[`foot_${side}`] = turn(-thigh - shin, 0, -roll); };

export const MOVES = {
  // Nobody stands like a post: the weight is on one leg, the hips tilt, the shoulders tilt back, the other knee is loose.
  idle: { seconds: 3.6, frames: 36, pose(t) {
    const out = {}, breath = wave(t), sway = wave(t, 0.2), tilt = 2.6 + 0.6 * sway;
    arms(out, 3.5 + 1.2 * breath, -2.5 + 1.2 * breath, 12);
    out.upperarm_l = mul(turn(0, 0, 3.5), out.upperarm_l); out.forearm_l = mul(turn(-6, 0, 0), out.forearm_l);
    Object.assign(out, { hips: turn(0, 3 + 1.2 * sway, tilt), spine: turn(0.8 * breath, -1, -1.3 * tilt), chest: turn(-1.3 * breath, -2.5 - 0.8 * sway, -0.45 * tilt), neck: turn(0.5 * breath, 0, 0.5 * tilt), head: turn(0.4 * breath, 1.5 + 2.2 * wave(t, 0.4), 0.9 * tilt + 0.8 * sway) });
    for (const [side, thigh, shin] of [["l", 1.5, 0], ["r", -11, 17]]) legs(out, side, thigh, shin, tilt);
    return out;
  } },
  walk: { seconds: 1.06, frames: 32, pose(t) {
    const out = {}, step = (late) => {
      const u = (t + late) % 1; // 0: this heel meets the ground; 0.62: its toes leave it
      const thigh = -(24 * cos(u * 2 * PI) + 2.5) - 6 * bump(u, 0.86, 0.12);
      const shin = 5 + 11 * bump(u, 0.13, 0.09) + 56 * bump(u, 0.73, 0.125);
      // The sole: heel first, flat, then rolling off over the toes.
      const sole = -17 * bump(u, 0, 0.055) + 26 * bump(u, 0.6, 0.075) - 6 * bump(u, 0.88, 0.08);
      return { thigh, shin, foot: sole - thigh - shin };
    };
    for (const [side, late, s] of [["l", 0, 1], ["r", 0.5, -1]]) { const p = step(late); out[`thigh_${side}`] = turn(p.thigh, 0, s * 1.5); out[`shin_${side}`] = turn(p.shin); out[`foot_${side}`] = turn(p.foot, 0, -s * 1.5); }
    const c = cos(t * 2 * PI);
    arms(out, 21 * c, -21 * c, 13);
    Object.assign(out, { hips: turn(1.5, -5 * c, -2 * wave(t)), spine: turn(1.5, 3 * c, 1.2 * wave(t)), chest: turn(1, 7 * c, 0.8 * wave(t)), neck: turn(-1.5, -2.5 * c, 0), head: turn(-1.5, -2.5 * c, 0) });
    return out;
  } },
};

/** One blow with the right fist: he winds up, steps into it and comes back to the pose he stood in. */
MOVES.strike = { seconds: 0.72, frames: 26, pose(t) {
  const k = between(BLOW, t), out = MOVES.idle.pose(0), y = (degrees) => turn(0, degrees, 0);
  arms(out, k.off, k.arm, 0);
  out.forearm_r = mul(turn(-k.elbow, 0, 0), turn(0, 0, -5 * (1 - k.fist)));
  out.forearm_l = mul(turn(-k.guard, 0, 0), turn(0, 0, 5 * (1 - k.fist)));
  for (const [side, s] of [["l", 1], ["r", -1]]) {
    close(out, side, s, k.fist);
  }
  // The body turns from the hips up; the head keeps looking where he strikes.
  out.hips = mul(y(k.hip), out.hips); out.spine = turn(k.lean * 0.5, k.chest * 0.35, 0); out.chest = turn(k.lean * 0.5, k.chest * 0.65, 0);
  out.neck = turn(-k.lean * 0.4, -(k.hip + k.chest) * 0.45, 0); out.head = turn(-k.lean * 0.5, -(k.hip + k.chest) * 0.5, 0);
  // Left foot forward, right foot behind, both soles flat; the legs do not turn with the hips.
  for (const [side, thigh, shin] of [["l", k.near, k.bend], ["r", k.far, k.back]]) legs(out, side, thigh, shin, 2.6 + 0.6 * wave(0, 0.2), -k.hip * 0.8);
  return out;
} };

/** Where every joint and the soles stand in a pose, with the hips at their rest height. */
export function stand(bones, pose) {
  const world = new Map();
  for (const b of bones) {
    const parent = world.get(b.parent), q = pose[b.name] || [0, 0, 0, 1], from = bones.find((x) => x.name === b.parent);
    const at = parent ? spin(parent.q, b.at.map((v, k) => v - from.at[k])).map((v, k) => v + parent.at[k]) : [...b.at];
    world.set(b.name, { at, q: parent ? mul(parent.q, q) : q });
  }
  return world;
}

/** [{ name, times, tracks: [{ bone, path, values }] }] ready for the GLB. The lowest point of the
 *  soles touches the ground in every picture, so nobody floats and nobody sinks. */
export function movesOf(bones, person, wanted = Object.keys(MOVES), table = MOVES) {
  const { foot, joints: J } = person.measure, heel = [0, -J.ankle[1], -foot.long * 0.22], toe = [0, -J.ankle[1], foot.long * 0.74];
  return wanted.map((name) => {
    const { seconds, frames, pose } = table[name], times = [], turns = new Map(bones.map((b) => [b.name, []])), hips = [];
    for (let i = 0; i <= frames; i += 1) {
      const p = pose(i === frames ? 0 : i / frames), world = stand(bones, p);
      let low = Infinity;
      for (const side of ["l", "r"]) { const f = world.get(`foot_${side}`); for (const point of [heel, toe]) low = min(low, f.at[1] + spin(f.q, point)[1]); }
      const rest = bones[0].at;
      times.push((i / frames) * seconds);
      hips.push(rest[0], rest[1] - low, rest[2]);
      for (const b of bones) turns.get(b.name).push(...(p[b.name] || [0, 0, 0, 1]));
    }
    return { name, times, tracks: [{ bone: "hips", path: "translation", values: hips }, ...bones.map((b) => ({ bone: b.name, path: "rotation", values: turns.get(b.name) }))] };
  });
}
// What bones/ builds its own moves with.
export { arms, close, legs, mul, spin, turn };
