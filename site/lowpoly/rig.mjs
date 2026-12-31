// The skeleton of a low-poly person, with the joint names of rig.js, so every move of Comet Kit works on it.
import { clamp } from "./shapes.mjs";

export const TALL = 64; // cells to the top of the head; one cell is 2.5 cm

/** Where the joints are for a body of this shape. */
export function placesOf({ female = false, broad = 1 } = {}) {
  const sx = (female ? 6.9 : 8.2) * broad, hip = female ? 3.4 : 3.5;
  return {
    hips: 34, waist: 38.5, chest: 39, chin: 52.6, shoulder: 49.2, neck: 51, crotch: 31, knee: 17.5, ankle: 4.6,
    sx, hip, elbow: [sx + 2.6, 39.6], wrist: [sx + 4.2, 30.8], broad: broad * (female ? 1.02 : 1.08), female,
  };
}

export function rigOf(m, carries = []) {
  const joint = (name, parent, x, y, z = 0) => ({ name, parent, pivot: [x, y, z] });
  const joints = [joint("root", null, 0, 0), joint("hips", "root", 0, m.hips), joint("chest", "hips", 0, m.chest), joint("head", "chest", 0, m.chin)];
  for (const [s, k] of [["l", -1], ["r", 1]]) {
    joints.push(joint(`arm_${s}`, "chest", k * m.sx, m.shoulder), joint(`fore_${s}`, `arm_${s}`, k * m.elbow[0], m.elbow[1]),
      joint(`hand_${s}`, `fore_${s}`, k * m.wrist[0], m.wrist[1]),
      joint(`leg_${s}`, "root", k * m.hip, m.hips - 2), joint(`shin_${s}`, `leg_${s}`, k * (m.hip + 0.5), m.knee), joint(`boot_${s}`, `shin_${s}`, k * (m.hip + 0.8), m.ankle));
  }
  const soles = Object.fromEntries([["l", -1], ["r", 1]].map(([s, k]) => [s, [0, 1, 2, 3].map((n) => [k * (m.hip + 0.9) + (n & 1 ? 1.8 : -1.8), 0, n >> 1 ? 4.6 : -2.2])]));
  const of = Object.fromEntries(carries.map((s) => [`held_${s}`, `hand_${s}`]));
  return { joints, of, soles, carries, bow: false, staff: carries.includes("l"), scale: 1, unit: 1 };
}

const two = (a, b, t) => (t <= 0.001 ? [[a, 1]] : t >= 0.999 ? [[b, 1]] : [[a, 1 - t], [b, t]]);

/** The bend at a knee or elbow: points near the joint follow both bones. */
export const bend = (above, below, at, wide = 1.6) => (p) => two(above, below, clamp((at + wide - p[1]) / (2 * wide)));

/** Cloth that hangs from the waist: the lower it is, the more it goes with the leg of its side. */
export const hang = (m, most = 0.72) => (p) => {
  const t = clamp((m.hips + 1 - p[1]) / (m.hips - m.knee)) * most, left = clamp(0.5 - p[0] / 5);
  if (t <= 0.001) return [["hips", 1]];
  return left > 0.5 ? two("hips", "leg_l", t * clamp(left * 1.4 - 0.2)) : two("hips", "leg_r", t * clamp((1 - left) * 1.4 - 0.2));
};

/** The trunk: hips below the waist, chest above, smoothly between. */
export const trunk = (m) => (p) => two("hips", "chest", clamp((p[1] - (m.waist - 1.5)) / 3));
