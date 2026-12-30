// A slime: one glossy drop that has settled on the floor, with a curl on top. No limbs at all;
// what it holds floats beside it.
import { frame } from "./builder.js";
import { face, beside } from "./limbs.js";
import { mix, deep } from "./palette.js";

export function slime(b, w, { headK, chub, held }) {
  const c = b.recipe.colours;
  c.light = mix(c.skin, "#ffffff", 0.6);
  c.core = deep(c.skin, 0.16);
  b.recipe.meshes.body = { fine: 1.5, shade: 0.3, look: "shiny" };
  b.bone("hips", undefined, [0, 0.2, 0]);
  b.bone("chest", "hips", [0, 0.5, 0]);
  b.bone("head", "chest", [0, 0.8, 0]);
  const at = [0, 0.66 * headK, 0];
  b.ball("foot of it", [0, 0.15, 0], [0.82 * chub, 0.15, 0.76 * chub], "skin", { bone: "hips" });
  b.ball("drop", [0, 0.48 * headK, 0], [0.66 * chub, 0.52 * headK, 0.6 * chub], "skin", { bone: "chest", blend: 0.24 });
  b.ball("crown of it", [0, 0.86 * headK, -0.02], [0.44 * chub, 0.4 * headK, 0.42 * chub], "skin", { bone: "head", blend: 0.3 });
  for (const [x, z, r] of [[0.74, 0.22, 0.13], [-0.66, -0.4, 0.15], [-0.7, 0.36, 0.1]]) b.ball("drip", [x * chub, r * 0.55, z * chub], [r, r * 0.55, r], "skin", { bone: "hips", blend: 0.1 });
  if (!w.hat && !w.crown && !w.horns) {
    b.curve("curl", [[0, 1.13 * headK, -0.02], [0.03, 1.33 * headK, -0.02], [0.15, 1.4 * headK, 0], [0.24, 1.32 * headK, 0.01]], [0.15, 0.085, 0.055, 0.035], "skin", { bone: "head", blend: 0.1 });
  }
  b.part("floor", "box", { at: [0, -0.3, 0], size: [1.2, 0.3, 1.2], round: 0.02 }, undefined, { cut: true, blend: 0.03 });
  b.dot("core", [0, 0.06, 0], [0.9, 0.2, 0.9], { soft: 0.2, strength: 0.8 });
  // Lights in the jelly.
  for (const [x, y, z, r] of [[-0.34, 0.95, 0.3, 0.085], [-0.45, 0.76, 0.3, 0.038], [0.5, 0.36, 0.3, 0.05], [-0.5, 0.42, -0.3, 0.075], [0.3, 0.9, -0.32, 0.06]]) {
    b.dot("light", b.out([0, 0.6 * headK, 0], [x, y - 0.6, z]), r, { soft: 0.008 });
  }
  const eye = face(b, w, { x: 0.21 * headK, y: 0.74 * headK, r: 0.13 * headK, yaw: 14, browWeight: w.mood ? 0.8 : 0, mouthY: 0.48 * headK, wide: 0.13 * headK, high: 0.1 * headK, plain: "big smile" });
  return {
    eye, f: frame(at, headK, [0, 1.6, 0]), head: { at, rx: 0.42 * chub, ry: 0.56 * headK, r: 0.5 * chub }, torso: { at: [0, 0.45, 0], r: 0.6 * chub },
    neck: null, wingRoot: [0.18, 0.72, -0.46 * chub], wingY: 0.7, capeLow: 0.1, packY: 0.6,
    hands: beside(0.68 * chub, 0.68), afloat: held.r || held.l, lean: 0.2, k: 0.9, between: 0.34, hornK: 0.75 * headK,
  };
}
