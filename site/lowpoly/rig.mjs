// The skeleton of a low-poly person: the joint names of rig.js, and a few more for cloth and long hair.
import { clamp } from "./shapes.mjs";

export const TALL = 64; // cells to the top of the head; one cell is 2.5 cm

/** Where the joints are for a body of this shape. */
export function placesOf({ female = false, broad = 1 } = {}) {
  const sx = (female ? 7.7 : 10.6) * broad, hip = female ? 3.4 : 3.6;
  return {
    hips: 34, waist: 38.5, chest: 39, chin: 52.6, shoulder: 49.2, neck: 51, crotch: 31, knee: 17.5, ankle: 4.6,
    // a strong stance: the feet apart, the arms held a little away from the body
    sx, hip, kneeX: hip + (female ? 0.8 : 1.3), footX: hip + (female ? 1.6 : 2.5), toes: female ? 9 : 15,
    elbow: [sx + 3.4, 39.8], wrist: [sx + 5.8, 31.4], broad: broad * (female ? 1.08 : 1.32), female,
  };
}

/** Bones for what swings: [name, parent, pivot]. A person has those that something hangs on. */
const LOOSE = (m) => [["cape", "chest", [0, 46, -3.8]], ["cape2", "cape", [0, 30, -5.8]], ["tail", "hips", [0, m.waist, -2.6]], ["front", "hips", [0, m.waist, 2.6]], ["locks", "head", [0, 61, -4.2]], ["beard", "head", [0, 54, 2.5]]];

export function rigOf(m, carries = [], { used = new Set(), weapon = null, shield = null } = {}) {
  const joint = (name, parent, x, y, z = 0) => ({ name, parent, pivot: [x, y, z] });
  const joints = [joint("root", null, 0, 0), joint("hips", "root", 0, m.hips), joint("chest", "hips", 0, m.chest), joint("head", "chest", 0, m.chin)];
  for (const [s, k] of [["l", -1], ["r", 1]]) {
    joints.push(joint(`arm_${s}`, "chest", k * m.sx, m.shoulder), joint(`fore_${s}`, `arm_${s}`, k * m.elbow[0], m.elbow[1]),
      joint(`hand_${s}`, `fore_${s}`, k * m.wrist[0], m.wrist[1]),
      joint(`leg_${s}`, "root", k * m.hip, m.hips - 2), joint(`shin_${s}`, `leg_${s}`, k * m.kneeX, m.knee), joint(`boot_${s}`, `shin_${s}`, k * m.footX, m.ankle));
  }
  for (const [name, parent, pivot] of LOOSE(m)) if (used.has(name)) joints.push({ name, parent, pivot });
  const big = m.female ? 1.18 : 1.42; // the soles reach as far as the boots clothes.mjs makes
  const soles = Object.fromEntries([["l", -1], ["r", 1]].map(([s, k]) => [s, [0, 1, 2, 3].map((n) => [k * (m.footX + 0.4) + (n & 1 ? 2.0 : -2.0), 0, (n >> 1 ? 4.85 : -2.2) * big])]));
  const of = Object.fromEntries(carries.map((s) => [`held_${s}`, `hand_${s}`]));
  return { joints, of, soles, carries, weapon, shield, bow: false, staff: carries.includes("l"), scale: 1, unit: 1 };
}

const two = (a, b, t) => (t <= 0.001 ? [[a, 1]] : t >= 0.999 ? [[b, 1]] : [[a, 1 - t], [b, t]]);

/** The bend at a knee or elbow: points near the joint follow both bones. */
export const bend = (above, below, at, wide = 1.6) => (p) => two(above, below, clamp((at + wide - p[1]) / (2 * wide)));

/** Cloth that hangs from the waist: the lower it is, the more it goes with the leg of its side. */
export const hang = (m, most = 0.72) => (p) => {
  const t = clamp((m.hips + 1 - p[1]) / (m.hips - m.knee)) * most, left = clamp(0.5 - p[0] / 5);
  if (t <= 0.001) return [["hips", 1]];
  const leg = left > 0.5 ? two("hips", "leg_l", t * clamp(left * 1.4 - 0.2)) : two("hips", "leg_r", t * clamp((1 - left) * 1.4 - 0.2));
  // wide cloth also swings on its own: the back on "tail", the front on "front"
  const own = most > 0.5 ? clamp((m.waist - p[1]) / 15) * clamp(Math.abs(p[2]) / 4.5) * (p[2] < 0 ? 0.75 : 0.45) : 0;
  return own > 0.001 ? [...leg.map(([name, share]) => [name, share * (1 - own)]), [p[2] < 0 ? "tail" : "front", own]] : leg;
};

/** The trunk: hips below the waist, chest above, smoothly between. */
export const trunk = (m) => (p) => two("hips", "chest", clamp((p[1] - (m.waist - 1.5)) / 3));
