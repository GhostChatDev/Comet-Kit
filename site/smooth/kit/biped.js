// The animal that stands on two legs: the bodies of the hand made cat and dragon, stretched and
// filled out by two numbers (leg length, chubbiness), with any head, tail and feet on them.
import { frame } from "./builder.js";

const two = { mirror: true };

/** Moves a point of the source body: feet stay, legs stretch, everything above rides on them. */
export function stretch(legK, chub, hip, foot = 0.15) {
  const y = (v) => (v <= foot ? v : v <= hip ? foot + (v - foot) * legK : v + (hip - foot) * (legK - 1));
  const p = (x, py, z) => [x * chub, y(py), z * chub];
  return Object.assign(p, { y, r: (v) => (Array.isArray(v) ? v.map((c) => c * chub) : v * chub) });
}

/** The head's frame: its source middle lifted with the body, the head made bigger about it. */
export function headFrame(S, source, headK, ry) {
  const [, y, z] = S(...source);
  return frame([0, y + (headK - 1) * ry * 0.55, z], headK, source);
}

function limbs(b, S, list) {
  for (const [id, shape, mesh, a, z, r, blend, bone, colour] of list) {
    const o = { ...two, mesh, bone, ...(blend === undefined ? {} : { blend }) };
    if (shape === "ball") b.ball(id, S(...a), z, colour, o);
    else b[shape](id, S(...a), S(...z), r, colour, o);
  }
}

/** A round soft animal: cat, bear, rabbit, and dogs and foxes that stand up. */
export function softBody(b, { legK, chub, claws, feet = 1, fat = 1 }) {
  const S = stretch(legK, chub, 0.48);
  b.bone("hips", undefined, S(0, 0.5, 0));
  b.bone("chest", "hips", S(0, 0.82, 0));
  b.bone("head", "chest", S(0, 1.15, 0.02));
  b.bone("arm", "chest", S(0.22, 0.9, 0.03), true);
  b.bone("hand", "arm", S(0.49, 0.64, 0.16), true);
  b.bone("leg", "hips", S(0.18, 0.46, 0), true);
  b.bone("foot", "leg", S(0.23, 0.18, 0.04), true);
  b.ball("belly", S(0, 0.65, 0), S.r([0.32 * fat, 0.4, 0.3 * fat]), "skin", { blend: 0.1, bone: "hips" });
  b.limb("neck", S(0, 0.85, 0), S(0, 1.2, 0.02), S.r([0.2, 0.19]), "skin", { blend: 0.1, bone: "chest" });
  limbs(b, S, [
    ["arm", "limb", "body", [0.22, 0.93, 0.02], [0.425, 0.79, 0.07], S.r([0.112, 0.09]), 0.05, "arm", "skin"],
    ["forearm", "limb", "body", [0.425, 0.79, 0.07], [0.49, 0.64, 0.16], S.r([0.09, 0.086]), 0.03, "arm", "skin"],
    ["paw", "ball", "body", [0.507, 0.588, 0.193], S.r([0.125, 0.112, 0.125]), 0, 0.03, "hand", "skin"],
    ["leg", "limb", "body", [0.19, 0.48, 0], [0.23, Math.max(0.2, 0.15 + (0.176 * chub - 0.15) / legK), 0.04], S.r([0.19, 0.16]), 0.1, "leg", "skin"],
    ["foot", "ball", "body", [0.25, 0.12, 0.13], [0.19 * chub, 0.12, 0.23 * feet], 0, 0.08, "foot", "skin"],
  ]);
  const z = 0.315 + (feet - 1) * 0.2;
  [[0.451, 0.54, 0.263], [0.517, 0.528, 0.278], [0.583, 0.54, 0.263]].forEach((p) => limbs(b, S, [["finger", "ball", "body", p, S.r([0.04, 0.05, 0.055]), 0, 0.012, "hand", "skin"]]));
  [[0.15, 0.07, z], [0.25, 0.07, z + 0.025], [0.35, 0.07, z]].forEach((p) => limbs(b, S, [["toe", "ball", "body", p, [0.055, 0.068, 0.075], 0, 0.012, "foot", "skin"]]));
  if (claws) {
    b.mesh("claws", { look: "shiny", swept: true });
    for (const [x, pz] of [[0.15, z], [0.25, z + 0.025], [0.35, z]]) b.cone("toe claw", S(x, 0.065, pz + 0.05), S(x, 0.042, pz + 0.12), 0.026, "claw", { ...two, mesh: "claws", bone: "foot" });
  }
  b.dot("belly", S(0, 0.03, 0.37 + (feet - 1) * 0.2), [0.5, 0.11, 0.13], { soft: 0.01 });
  b.dot("belly", S(0.522, 0.513, 0.293), [0.15, 0.07, 0.09], { soft: 0.01, mirror: true });
  const hand = S(0.507, 0.588, 0.193);
  return {
    S, head: { source: [0, 1.52, 0], ry: 0.5 }, torso: { at: S(0, 0.66, 0), r: 0.32 * chub },
    belly: { at: S(0, 0.65, 0.3 * fat), size: [0.2 * chub * fat, 0.3, 0.16 * fat] }, neck: { y: S.y(1.015), z: 0 },
    wingY: S.y(0.93), capeLow: S.y(0.32), packY: S.y(0.72),
    hands: { r: [-hand[0], hand[1], hand[2]], l: hand }, tailRoot: S(0, 0.52, -0.24), k: 1,
  };
}

/** The lizard's body: big thighs, long feet with claws, short arms with three fingers. */
export function scalyBody(b, { legK, chub, fat = 1 }) {
  const S = stretch(legK, chub, 0.55);
  b.bone("hips", undefined, S(0, 0.6, 0));
  b.bone("chest", "hips", S(0, 1.05, 0));
  b.bone("head", "chest", S(0, 1.5, 0.05));
  b.bone("arm", "chest", S(0.31, 1.09, 0.08), true);
  b.bone("forearm", "arm", S(0.5, 0.87, 0.19), true);
  b.bone("hand", "forearm", S(0.5, 0.73, 0.42), true);
  b.bone("leg", "hips", S(0.3, 0.55, 0.05), true);
  b.bone("foot", "leg", S(0.38, 0.18, 0.2), true);
  b.ball("belly", S(0, 0.74, 0), S.r([0.46 * fat, 0.55, 0.43 * fat]), "skin", { bone: "hips" });
  b.limb("neck", S(0, 1.08, 0.02), S(0, 1.5, 0.08), S.r([0.27, 0.29]), "skin", { blend: 0.22, bone: "chest" });
  b.mesh("claws", { look: "shiny", swept: true });
  limbs(b, S, [
    ["arm", "limb", "body", [0.3, 1.11, 0.08], [0.5, 0.87, 0.19], S.r([0.155, 0.098]), 0.1, "arm", "skin"],
    ["forearm", "limb", "body", [0.5, 0.87, 0.19], [0.5, 0.73, 0.42], S.r([0.098, 0.084]), 0.05, "forearm", "skin"],
    ["palm", "ball", "body", [0.5, 0.7, 0.46], S.r([0.11, 0.085, 0.1]), 0, 0.05, "hand", "skin"],
    ["thigh", "ball", "body", [0.34, 0.43, 0.08], S.r([0.25, 0.3, 0.31]), 0, 0.1, "leg", "skin"],
    ["foot", "ball", "body", [0.38, 0.125, 0.3], [0.21 * chub, 0.125, 0.28], 0, 0.12, "foot", "skin"],
  ]);
  for (const x of [0.43, 0.51, 0.59]) {
    b.limb("finger", S(x, 0.685, 0.49), S(x - 0.008, 0.64, 0.56), [0.052, 0.045], "skin", { ...two, blend: 0.025, bone: "hand" });
    b.cone("claw", S(x - 0.01, 0.63, 0.57), S(x - 0.014, 0.59, 0.625), 0.033, "claw", { ...two, mesh: "claws", bone: "hand" });
  }
  for (const [x, tip] of [[0.26, 0.241], [0.385, 0.385], [0.51, 0.529]]) {
    b.ball("toe", S(x, 0.08, 0.55), [0.076, 0.082, 0.105], "skin", { ...two, blend: 0.022, bone: "foot" });
    b.cone("toe claw", S(x, 0.07, 0.61), S(tip, 0.04, 0.705), 0.045, "claw", { ...two, mesh: "claws", bone: "foot" });
  }
  const hand = S(0.5, 0.7, 0.46);
  return {
    S, head: { source: [0, 1.82, 0.08], ry: 0.5 }, torso: { at: S(0, 0.8, 0), r: 0.46 * chub },
    belly: { at: S(0, 0.83, 0.45 * fat), size: [0.27 * chub * fat, 0.55, 0.36] }, neck: { y: S.y(1.3), z: 0.04 },
    wingY: S.y(1.08), capeLow: S.y(0.35), packY: S.y(0.9),
    hands: { r: [-hand[0], hand[1], hand[2]], l: hand }, tailRoot: S(0, 0.5, -0.3), k: 1,
  };
}
