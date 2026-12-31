// A ghost: a round head that runs into a gown with a wavy hem, two little arms, and a wisp that
// trails down to the floor instead of legs.
import { frame } from "./builder.js";
import { face, beside } from "./limbs.js";
import { mix } from "./palette.js";

const { sin, cos, PI } = Math;

export function ghost(b, w, { headK, chub, held }) {
  const c = b.recipe.colours;
  c.wisp = w.colours.second ?? mix(c.skin, "#8f86e8", 0.6);
  b.recipe.meshes.body = { fine: 1.5, shade: 0.35 };
  b.bone("hips", undefined, [0, 0.65, 0]);
  b.bone("chest", "hips", [0, 0.95, 0]);
  b.bone("head", "chest", [0, 1.2, 0]);
  b.bone("tail1", "hips", [0, 0.5, -0.05]);
  b.bone("arm", "chest", [0.36, 0.98, 0.05], true);
  b.bone("hand", "arm", [0.66, 0.9, 0.24], true);
  const at = [0, 1.38, 0], f = frame(at, headK, at);
  b.ball("head", at, f.len([0.5, 0.47, 0.45]), "skin", { bone: "head" });
  b.limb("gown", [0, 1.2, 0], [0, 0.72, -0.02], [0.4 * chub, 0.47 * chub], "skin", { bone: "chest", blend: 0.2 });
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * 2 * PI;
    b.cone("hem", [sin(a) * 0.3 * chub, 0.72, cos(a) * 0.28 * chub - 0.02], [sin(a) * 0.52 * chub, 0.34, cos(a) * 0.48 * chub - 0.02], 0.19, "skin", { bone: "hips", blend: 0.09 });
  }
  const long = w.tail === "long" ? 1.4 : w.tail === "short" ? 0.7 : 1;
  if (w.tail !== false) {
    b.curve("wisp", [[0, 0.62, -0.04], [0.04, 0.34, -0.1], [0.02, 0.15, -0.22 * long], [-0.08, 0.075, -0.44 * long], [-0.24, 0.1, -0.56 * long], [-0.3, 0.2, -0.6 * long]],
      [0.28, 0.19, 0.12, 0.075, 0.045, 0.015], "skin", { bone: "tail1", blend: 0.12 });
  } else b.curve("wisp", [[0, 0.62, -0.04], [0.02, 0.3, -0.04], [0, 0.06, -0.02]], [0.28, 0.16, 0.06], "skin", { bone: "tail1", blend: 0.12 });
  b.curve("little arm", [[0.34 * chub, 1.02, 0.04], [0.55 * chub, 0.93, 0.16], [0.68 * chub, 0.96, 0.27]], [0.13, 0.1, 0.075], "skin", { bone: "arm", blend: 0.08, mirror: true });
  // The hem and the wisp take on the colour of dusk.
  b.paint("wisp", "ball", { at: [0, 0.12, -0.15], size: [0.9, 0.55, 0.9] }, { soft: 0.35 });
  const eye = face(b, w, { x: 0.19 * f.k, y: f(0, 1.42, 0)[1], r: 0.135 * f.k, yaw: 14, browWeight: w.mood ? 0.8 : 0, mouthY: f(0, 1.15, 0)[1], wide: 0.09 * f.k, high: 0.085 * f.k, plain: "big smile" });
  return {
    eye, f: frame(at, f.k, [0, 1.6, 0]), head: { at, rx: 0.48 * f.k, ry: 0.46 * f.k, r: 0.48 * f.k }, torso: { at: [0, 0.9, 0], r: 0.4 * chub },
    neck: { y: 1.04, z: 0 }, wingRoot: [0.16, 1.05, -0.38 * chub], wingY: 1.05, capeLow: 0.3, packY: 0.9,
    hands: beside(0.74 * chub, 0.9, 0.3), afloat: held.r || held.l, lean: 0.25, k: 0.85, between: 0.36,
  };
}
