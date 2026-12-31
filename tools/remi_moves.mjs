// The moves Remi's 3D adventure asks for, made from our own move keys and timed for its rules.
// A game moves the hero itself, so jump and fall hold no height.
import { MOVES, poseAt, transformsOf } from "../site/rig.js";
import { movePose, keyed, stand } from "../site/moves-more.js";

const both = (joint, angles) => ({ [`${joint}_l`]: angles, [`${joint}_r`]: angles });
// "out" spreads the arms: for the left arm, which hangs on the -x side, that is a turn below zero.
const arms = (fwd, out = 0, bend = 0) => ({ arm_l: { fwd, rz: -out }, arm_r: { fwd, rz: out }, ...both("fore", { fwd: bend }) });
const legs = (thigh, knee) => ({ ...both("leg", { fwd: thigh }), ...both("shin", { fwd: -knee }), ...both("boot", { fwd: knee - thigh }) });
const stride = { leg_l: { fwd: 30 }, shin_l: { fwd: -22 }, leg_r: { fwd: -24 }, shin_r: { fwd: -6 } };
// The right arm with its hand: the hand angle keeps the blade where the blow needs it.
const blade = (fwd, rz, bend, hand) => ({ arm_r: { fwd, rz }, fore_r: { fwd: bend }, hand_r: { fwd: hand } });

const DIP = { chest: { fwd: -14 }, head: { fwd: 8 }, ...legs(30, 55), ...arms(-40, 10, 25) };
const RISE = { chest: { fwd: 6 }, head: { fwd: 8 }, ...legs(8, 14), ...arms(155, 16, 10) };
const TUCK = { chest: { fwd: -8 }, ...legs(46, 82), ...arms(105, 30, 35) };
const DROP = { chest: { fwd: 8 }, head: { fwd: -14 }, leg_l: { fwd: 26 }, shin_l: { fwd: -34 }, leg_r: { fwd: -8 }, shin_r: { fwd: -20 }, ...arms(60, 75, 20) };
const FLAP = { ...DROP, leg_l: { fwd: 8 }, leg_r: { fwd: 20 }, ...arms(45, 92, 10) };
const LAND = { chest: { fwd: -26 }, head: { fwd: 16 }, ...legs(48, 88), ...arms(20, 40, 25) };
const LOW = { chest: { fwd: 8 }, leg_r: { fwd: 30 }, shin_r: { fwd: -55 }, leg_l: { fwd: -6 }, ...arms(-30, 14, 70) };
const FLY = { chest: { fwd: -40 }, head: { fwd: 30 }, leg_l: { fwd: 48 }, shin_l: { fwd: -30 }, leg_r: { fwd: -55 }, shin_r: { fwd: -25 }, ...arms(-75, 18, 8) };
const OUCH = { chest: { fwd: 30, ry: 9 }, head: { fwd: 24, ry: -18 }, leg_r: { fwd: -24 }, shin_r: { fwd: -24 }, ...arms(60, 55, 45) };
const THROWN = { root: { fwd: 45 }, chest: { fwd: 14 }, head: { fwd: -16 }, ...legs(55, 40), ...arms(140, 45, 15) };
const FLAT = { root: { fwd: 90 }, head: { fwd: -6 }, leg_l: { fwd: 6, rz: -9 }, leg_r: { fwd: 14, rz: 9 }, shin_r: { fwd: -22 }, ...arms(12, 62, 12) };
const BOUNCE = { ...FLAT, root: { fwd: 84 }, ...legs(30, 30) };

// [name, seconds, pictures, keys]; a key is [moment, pose, how to arrive, height in cells].
const AIR = [
  ["jump", 0.34, 8, [[0, {}], [0.2, DIP, "out"], [0.55, RISE, "in"], [1, TUCK, "soft"]]],
  ["fall", 0.4, 8, [[0, DROP], [0.5, FLAP, "soft"], [1, DROP, "soft"]]],
  ["land", 0.16, 6, [[0, DROP], [0.35, LAND, "out"], [1, {}, "soft"]]],
  ["dash", 0.28, 8, [[0, {}], [0.15, LOW, "out"], [0.32, FLY, "in"], [0.8, FLY], [1, {}, "soft"]]],
  ["hurt", 0.32, 8, [[0, {}], [0.2, OUCH, "out"], [0.55, OUCH], [1, {}, "soft"]]],
];
// Three blows that cut in the middle of the clip: down across, back the other way, and a leaping chop.
const BLOWS = [
  ["sword_1", 0.3, 12, [[0, {}],
    [0.22, { chest: { ry: 28, fwd: 6 }, head: { ry: -20 }, ...blade(150, -35, 30, -130), arm_l: { fwd: 35, rz: 20 } }, "out"],
    [0.45, { ...stride, chest: { ry: -30, fwd: -16 }, head: { ry: 22, fwd: 8 }, ...blade(45, 25, 10, -135), arm_l: { fwd: -35, rz: 18 } }, "in"],
    [0.68, { ...stride, chest: { ry: -34, fwd: -16 }, head: { ry: 24, fwd: 8 }, ...blade(35, 30, 10, -125), arm_l: { fwd: -38, rz: 18 } }],
    [1, {}, "soft"]]],
  ["sword_2", 0.34, 12, [[0, {}],
    [0.22, { chest: { ry: -42 }, head: { ry: 32 }, ...blade(80, 45, 75, -150), arm_l: { fwd: -25, rz: 25 } }, "out"],
    [0.47, { leg_r: { fwd: 30 }, shin_r: { fwd: -22 }, leg_l: { fwd: -22 }, chest: { ry: 38, fwd: -8 }, head: { ry: -28 }, ...blade(88, -75, 5, -172), arm_l: { fwd: 25, rz: 35 } }, "in"],
    [0.7, { leg_r: { fwd: 30 }, shin_r: { fwd: -22 }, leg_l: { fwd: -22 }, chest: { ry: 45, fwd: -8 }, head: { ry: -32 }, ...blade(80, -88, 5, -172), arm_l: { fwd: 30, rz: 35 } }],
    [1, {}, "soft"]]],
  ["sword_3", 0.48, 16, [[0, {}],
    [0.2, { ...DIP, ...blade(100, -10, 40, -140) }, "out"],
    [0.34, { chest: { fwd: 22 }, head: { fwd: -10 }, ...legs(30, 70), ...arms(172, 6, 20), hand_r: { fwd: -140 } }, "in", 12],
    [0.54, { ...stride, chest: { fwd: -38 }, head: { fwd: 26 }, leg_l: { fwd: 55 }, shin_l: { fwd: -62 }, ...arms(52, -8, 5), hand_r: { fwd: -150 } }, "in"],
    [0.76, { ...stride, chest: { fwd: -40 }, head: { fwd: 26 }, leg_l: { fwd: 55 }, shin_l: { fwd: -62 }, ...arms(45, -8, 5), hand_r: { fwd: -145 } }],
    [1, {}, "soft"]]],
];
const FLUNG = [[0, {}], [0.1, OUCH, "out"], [0.3, THROWN, "out", 14], [0.52, FLAT, "in"], [0.64, BOUNCE, "out", 4], [0.76, FLAT, "in"], [1, FLAT]];

// The same blow with the other hand, for a hero who holds the thing on the left.
const mirrored = (pose) => Object.fromEntries(Object.entries(pose).map(([joint, a]) => [joint.replace(/_([lr])$/, (_, s) => (s === "l" ? "_r" : "_l")),
  { ...a, ...(a.ry ? { ry: -a.ry } : {}), ...(a.rz ? { rz: -a.rz } : {}) }]));

// Lying down, the body rests on the ground, not the lower boot. A cape, a hat or a held thing does
// not count, or it would hold the hero up in the air.
const BODY = /^(torso|chest_|hips_|head$|leg_|shin_|boot_)/;
function lie(rig, drawn, pose, air) {
  const all = transformsOf(rig, pose);
  let low = Infinity;
  for (const { name, at, size } of drawn.parts.filter((p) => BODY.test(p.name))) {
    const { m, t } = all[rig.of[name]];
    for (let n = 0; n < 8; n += 1) {
      const p = [at[0] + (n & 1) * size[0], at[2] + ((n >> 1) & 1) * size[2], at[1] + (n >> 2) * size[1]];
      low = Math.min(low, m[1][0] * p[0] + m[1][1] * p[1] + m[1][2] * p[2] + t[1]);
    }
  }
  return { ...pose, root: { ...pose.root, dy: air * (rig.scale ?? 1) - low } };
}

/** [{ id, seconds, frames, loop, pose(t) }] for a hero drawn as `drawn`. */
export function remiClips(rig, drawn) {
  const left = rig.carries.includes("l") && !rig.carries.includes("r");
  const own = (id, loop, more = {}) => ({ ...MOVES.find((m) => m.id === id), id, loop, pose: (t) => (id === "walk" || id === "idle" ? poseAt(rig, id, t) : movePose(rig, id, t)), ...more });
  const clip = ([id, seconds, frames, keys], pose) => ({ id, seconds, frames, loop: false, pose: (t) => pose(keyed(keys, t)) });
  // A carried thing is turned back by as much as its arm is spread, or it would tip into the face.
  const level = (pose) => {
    for (const s of rig.carries) {
      const spread = pose[`arm_${s}`]?.rz;
      if (spread) pose[`hand_${s}`] = { ...pose[`hand_${s}`], rz: -spread };
    }
    return pose;
  };
  return [
    own("idle", true), own("walk", true),
    { id: "run", seconds: 0.5, frames: 8, loop: true, pose: (t) => movePose(rig, "run", t) },
    ...AIR.map((row) => clip(row, ({ pose, air }) => level(stand(rig, pose, air, row[0] === "dash" || row[0] === "hurt" ? "" : "upright")))),
    clip(["flung_down", 1.3, 24, FLUNG], ({ pose, air }) => lie(rig, drawn, pose, air)),
    ...BLOWS.map((row) => clip(row, ({ pose, air }) => stand(rig, left ? mirrored(pose) : pose, air, ""))),
    own("strike", false), { id: "win", seconds: 1.6, frames: 20, loop: false, pose: (t) => movePose(rig, "win", t) },
  ];
}
