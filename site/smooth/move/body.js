// What a rigged character has to move with: its legs, arms, wings, tail and so on, its size, and
// the points that must not go into its head, its trunk or the floor.
import { sub } from "./turn.js";

const { max, min, hypot } = Math;
const SIDES = [["r", "R", -1], ["l", "L", 1]];

/** Some points of the meshes, each with the bone that leads it. */
function samples(made, step) {
  const out = [];
  for (const mesh of made.meshes) {
    for (let v = 0; v < mesh.positions.length / 3; v += step) {
      const p = [mesh.positions[v * 3], mesh.positions[v * 3 + 1], mesh.positions[v * 3 + 2]];
      out.push({ p, bone: made.bones[mesh.joints[v * 4]].name, mesh: mesh.name, v });
    }
  }
  return out;
}

/** The round form that holds these points: middle and half sizes. */
function around(points) {
  if (points.length < 8) return null;
  const low = [0, 1, 2].map((i) => min(...points.map((q) => q.p[i]))), high = [0, 1, 2].map((i) => max(...points.map((q) => q.p[i])));
  return { at: low.map((v, i) => (v + high[i]) / 2), r: low.map((v, i) => (high[i] - v) / 2) };
}

export function bodyOf(recipe, made) {
  const bones = new Map(made.bones.map((b) => [b.name, b]));
  const has = (n) => bones.has(n);
  const some = samples(made, 3);
  const height = max(...some.map((s) => s.p[1]));
  const low = (bone) => min(9, ...some.filter((s) => s.bone === bone).map((s) => s.p[1]));
  const legs = [], arms = [];
  for (const [s, S, side] of SIDES) {
    const chain = (a, b, c) => ({ upper: a, lower: b, foot: c, side, at: [a, b, c].map((n) => bones.get(n).at) });
    if (has(`shin_${s}`)) legs.push({ ...chain(`leg_${s}`, `shin_${s}`, `foot_${s}`), key: `f${S}`, pole: 1, front: false });
    const arm = has(`arm_${s}`) ? `arm_${s}` : has(`wing_${s}`) && has(`hand_${s}`) ? `wing_${s}` : null;
    const fore = [`elbow_${s}`, `forearm_${s}`].find(has);
    // An arm whose hand is on the floor at rest is a front leg.
    if (arm && fore && has(`hand_${s}`) && low(`hand_${s}`) < height * 0.06) {
      legs.push({ ...chain(arm, fore, `hand_${s}`), key: `g${S}`, pole: -1, front: true });
    } else if (arm && has(`hand_${s}`)) arms.push({ upper: arm, lower: fore ?? `hand_${s}`, hand: `hand_${s}`, side, S: s });
    else if (has(`hand_${s}`)) arms.push({ upper: `hand_${s}`, lower: `hand_${s}`, hand: `hand_${s}`, side, S: s, lone: true });
    else if (arm) arms.push({ upper: arm, lower: arm, hand: arm, side, S: s });
  }
  const bird = recipe.plan === "bird";
  const named = (test) => made.bones.filter((b) => test.test(b.name)).map((b) => b.name);
  const hind = legs.find((l) => !l.front) ?? legs[0];
  const reach = hind ? max(0.08, hind.at[0][1] - hind.at[2][1]) : height * 0.16;
  const kind = String(recipe.name ?? "").replace(/^(Baby|Cute|Scary|Angry|Happy|Sleepy) /, "").toLowerCase();
  const tentacles = [1, 2, 3, 4, 5, 6, 7, 8].filter((i) => has(`arm${i}`)).map((i) => {
    const at = bones.get(`arm${i}`).at, hips = bones.get("hips").at, d = [at[0] - hips[0], 0, at[2] - hips[2]], l = hypot(...d) || 1;
    return { i, bones: named(new RegExp(`^arm${i}(_\\d)?$`)), out: d.map((v) => v / l) };
  });
  const wings = bird ? [] : SIDES.filter(([s]) => has(`wing_${s}`)).map(([s, , side]) => ({ bones: named(new RegExp(`^wing_${s}(_\\d)?$`)), side }));
  const items = new Set(made.meshes.filter((m) => /^(grip|hilt|blade|ridge|shield|orb)|afloat/.test(m.name)).map((m) => m.name));
  return {
    recipe, made, bones, has, height, legs, arms, reach, kind, tentacles, wings, items, some,
    plan: recipe.plan ?? "biped",
    four: legs.length === 4,
    hips: bones.get("hips")?.at ?? [0, height / 2, 0],
    tail: named(/^tail\d(_\d)?$/),
    ears: SIDES.filter(([s]) => has(`ear_${s}`)).map(([s, , side]) => ({ bone: `ear_${s}`, side })),
    fins: SIDES.filter(([s]) => has(`fin_${s}`)).map(([s, , side]) => ({ bone: `fin_${s}`, side })),
    capes: named(/^cape(_\d)?$/),
    head: around(some.filter((q) => q.bone === "head" && /^(body|dome)/.test(q.mesh))),
    trunk: around(some.filter((q) => (q.bone === "hips" || q.bone === "chest") && /^(body|suit|armour)/.test(q.mesh))),
  };
}

/** How deep a point is in a round form that rides on a placed bone: 0 outside, 1 at its middle. */
export function depth(form, bone, p) {
  if (!form || !bone) return 0;
  const [x, y, z, w] = bone.turn, d = sub(p, bone.at);
  // Turned back into the bone's own directions.
  const q = [-x, -y, -z], t = [2 * (q[1] * d[2] - q[2] * d[1]), 2 * (q[2] * d[0] - q[0] * d[2]), 2 * (q[0] * d[1] - q[1] * d[0])];
  const local = [d[0] + w * t[0] + q[1] * t[2] - q[2] * t[1], d[1] + w * t[1] + q[2] * t[0] - q[0] * t[2], d[2] + w * t[2] + q[0] * t[1] - q[1] * t[0]];
  const far = hypot(...local.map((v, i) => (v + bone.rest[i] - form.at[i]) / form.r[i]));
  return max(0, 1 - far);
}
