// The fire swordsman: spiky brown hair, a long black coat with crimson lining and gold edges, a fur collar, a dark sword, a flame in his hand.
import { body } from "./hero-body.js";
import { head } from "./hero-head.js";
import { skin } from "./kit.js";
import { MAN, bonesOf } from "./hero.js";
import { sleeves, band, strip, block } from "./wear.js";
import { coat, furCollar, spikyHair, sword, flame } from "./coat.js";
import { MOVES, stand } from "../smooth/sculpt/person-moves.js";

const SKIN = [232, 178, 140], DEEP = [196, 128, 104], BLACK = [38, 34, 40], WHITE = [238, 234, 228], RED = [150, 30, 40], GOLD = [214, 164, 70];
// Eleven colours; several names share one.
export const palette = {
  skin: SKIN, skinDeep: DEEP, socket: DEEP, earIn: DEEP, lipUp: DEEP, lipLow: DEEP, eyeWhite: WHITE, light: WHITE, shirt: WHITE, iris: [196, 44, 44], pupil: BLACK, lash: BLACK, coat: BLACK, tie: BLACK,
  brow: [104, 66, 46], hair: [104, 66, 46], vest: [66, 56, 64], lining: RED, gold: GOLD, fur: [226, 214, 190], fire: [236, 96, 40], glow: [250, 204, 96],
};
// The left forearm is held up in the idle, palm under the flame.
const HOLD = { forearm_l: [-0.7071, 0, 0, 0.7071] };
const turn = ([x, y, z, w], v) => { const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };

export function swordsman({ fire = true, armed = true } = {}) {
  const F = MAN, { joints: J, spine: Y } = F, out = [];
  const front = (r, c) => { const k = Math.min(c, 13 - c); return r > 8 ? "coat" : k === 0 && r < 5 ? "shirt" : "vest"; };
  out.push(...body(J, Y, { lean: true, torso: front, arm: "coat", leg: (r) => (r >= 8 ? "vest" : "coat"), feet: "vest" }));
  const neck = [[1.47, 0.066, 0.06, -0.03], [1.53, 0.056, 0.054, -0.02], [1.6, 0.054, 0.058, -0.008]].map(([y, w, d, z]) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * Math.PI; return [Math.sin(a) * w, y - Math.cos(a) * 0.012, z + Math.cos(a) * d]; }));
  out.push(skin(neck, (_, r) => (r === 0 ? [["chest", 0.5], ["neck", 0.5]] : r === 1 ? [["neck", 1]] : [["neck", 0.4], ["head", 0.6]])));
  out.push(...head(F.head, { kind: "man", frown: 0.6, brow: 0.8 }), ...spikyHair(F.head));
  // Tie, buttons, belt.
  out.push(strip([[0, 1.44, 0.1, 0.02], [0, 1.41, 0.12, 0.014], [0, 1.3, 0.132, 0.024], [0, 1.24, 0.118, 0.004]], "tie", "chest", { thick: 0.012 }));
  for (const y of [1.2, 1.14, 1.08]) for (const x of [-0.035, 0.035]) out.push(block([x, y, 0.108 + (1.2 - y) * 0.02], [0.009, 0.009, 0.006], "gold", "spine"));
  out.push(band([[1.0, 0.004], [1.0, 0.014], [0.955, 0.014], [0.955, 0.004]], Y, "coat"), block([0, 0.978, 0.112], [0.03, 0.026, 0.008], "gold", "hips"));
  // Boots: a turned top, a shaft down to the shoe and a gold strap.
  out.push(...sleeves(J, "leg", [[1.44, 0.004], [1.45, 0.016], [1.56, 0.014], [1.57, 0.011], [1.7, 0.01], [1.94, 0.006]], "vest"), ...sleeves(J, "leg", [[1.76, 0.004], [1.765, 0.016], [1.82, 0.016], [1.825, 0.004]], "gold"));
  // The coat, its sleeves with wide crimson cuffs, the fur.
  out.push(...coat(Y, J, { rows: [[1.47, 0.03], [1.4, 0.03], [1.3, 0.028], [1.15, 0.026], [1.03, 0.028], [0.93, 0.034], [0.75, 0.034], [0.56, 0.034], [0.36, 0.034]], flare: 0.8 }));
  out.push(...sleeves(J, "arm", [[-0.2, 0.014], [0.1, 0.02], [0.9, 0.018], [1.1, 0.02], [1.5, 0.024], [1.6, 0.03], [1.601, 0.044], [1.84, 0.05], [1.88, 0.052], [1.881, 0.014]], (r) => ["coat", "coat", "coat", "coat", "coat", "gold", "lining", "gold", "lining"][r]));
  out.push(...furCollar({ count: 11 }));
  if (armed) out.push(...sword(J));
  if (fire) {
    // Where the palm is when the forearm is held up, and the way back from there to the rest pose.
    const bones = bonesOf(F), rest = bones.find((b) => b.name === "hand_l").at, W = stand(bones, { ...MOVES.idle.pose(0), ...HOLD }).get("hand_l"), inv = [-W.q[0], -W.q[1], -W.q[2], W.q[3]], back = (p) => turn(inv, p.map((v, k) => v - W.at[k])).map((v, k) => v + rest[k]);
    const palm = turn(W.q, [0.05, -0.04, 0]).map((v, k) => v + W.at[k]);
    out.push(...flame([palm[0], palm[1] + 0.07, palm[2]], back, { size: 1.7 }));
  }
  return { name: "Fire swordsman", frame: F, pieces: out, palette, hold: fire ? { idle: HOLD } : null };
}
