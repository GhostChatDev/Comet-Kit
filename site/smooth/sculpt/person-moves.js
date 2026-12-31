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
const arms = (out, left, right, bend = 10) => {
  for (const [side, s, swing] of [["l", 1, left], ["r", -1, right]]) {
    out[`upperarm_${side}`] = turn(swing, 0, -s * HANG);
    // The elbow bends forward more as the arm comes forward.
    out[`forearm_${side}`] = mul(turn(-(bend + max(0, -swing) * 0.55), 0, 0), turn(0, 0, s * 5));
    out[`hand_${side}`] = turn(0, 0, s * 5);
    for (const [i, f] of ["index", "middle", "ring", "little"].entries()) out[`${f}_${side}`] = turn(0, 0, -s * (17 + 4 * i));
    out[`thumb_${side}`] = turn(9, 0, -s * 12);
  }
};

export const MOVES = {
  idle: { seconds: 3.6, frames: 36, pose(t) {
    const out = {}, breath = wave(t), sway = wave(t, 0.2);
    arms(out, 1.2 * breath, 1.2 * breath);
    Object.assign(out, { hips: turn(0, 1.2 * sway, 0.7 * sway), spine: turn(0.8 * breath, 0, -0.6 * sway), chest: turn(-1.3 * breath, -0.8 * sway, 0), neck: turn(0.5 * breath, 0, 0), head: turn(0.4 * breath, 2.2 * wave(t, 0.4), 0.8 * sway) });
    for (const [side, s] of [["l", 1], ["r", -1]]) { out[`thigh_${side}`] = turn(0, 0, s * 3.2 - 0.7 * sway); out[`foot_${side}`] = turn(0, 0, -s * 3.2); }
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
export function movesOf(bones, person, wanted = Object.keys(MOVES)) {
  const { foot, joints: J } = person.measure, heel = [0, -J.ankle[1], -foot.long * 0.22], toe = [0, -J.ankle[1], foot.long * 0.74];
  return wanted.map((name) => {
    const { seconds, frames, pose } = MOVES[name], times = [], turns = new Map(bones.map((b) => [b.name, []])), hips = [];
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
