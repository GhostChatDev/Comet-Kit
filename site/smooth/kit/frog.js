// A frog: a squat seat of a body, a wide head with the eyes up on two bumps, folded thighs,
// long toes. No neck.
import { frame } from "./builder.js";
import { face, arms, foot } from "./limbs.js";
import { mouth } from "./face.js";
import { deep } from "./palette.js";

export function frog(b, w, { P, headK, chub, held }) {
  const c = b.recipe.colours;
  c.blush = "#ff5c8a";
  c.spot = w.colours.second ?? deep(c.skin, 0.22);
  b.bone("hips", undefined, P(0, 0.4, -0.05));
  b.bone("chest", "hips", P(0, 0.65, 0));
  b.bone("head", "chest", P(0, 0.85, 0.05));
  b.bone("leg", "hips", P(0.36, 0.42, -0.1), true);
  b.bone("foot", "leg", P(0.5, 0.1, 0.15), true);
  const at = P(0, 1.02, 0.04), f = frame(at, headK, [0, 1.02, 0.04]);
  b.ball("belly", P(0, 0.58, -0.02), [0.42 * chub, 0.42, 0.38 * chub], "skin", { bone: "hips" });
  b.ball("head", f(0, 1.02, 0.04), f.len([0.6, 0.36, 0.46]), "skin", { bone: "head", blend: 0.14 });
  b.ball("eye bump", f(0.28, 1.3, 0.1), f.len([0.23, 0.23, 0.22]), "skin", { bone: "head", blend: 0.09, mirror: true });
  // The folded hind legs: a big thigh at each side, the shin back down to the foot.
  b.ball("thigh", P(0.45, 0.4, -0.12), [0.19 * chub, 0.3, 0.27], "skin", { bone: "leg", blend: 0.07, mirror: true, turn: [-35, 0, -20] });
  b.limb("shin", P(0.55, 0.3, -0.26), P(0.52, 0.09, 0.02), [0.12, 0.08], "skin", { bone: "leg", blend: 0.06, mirror: true });
  foot(b, [0.53 * chub, 0.16], [0.14, 0.065, 0.2], "skin", { toes: 3, long: 1.15 });
  const rest = [0.27 * chub, 0.1, 0.45];
  const hands = arms(b, held, { shoulder: P(0.27, 0.68, 0.16), rest, grip: P(0.72, 0.6, 0.3), r: [0.11, 0.08], hand: 0.095, fingers: 3 });
  b.dot("belly", P(0, 0.56, 0.36), [0.3 * chub, 0.34, 0.24], { soft: 0.012 });
  b.dot("belly", f(0, 0.82, 0.3), f.len([0.46, 0.14, 0.3]), { soft: 0.012 });
  const [ex, ey] = f(0.28, 1.33, 0);
  const eye = face(b, w, { x: ex, y: ey, r: 0.15 * f.k, yaw: 12, browWeight: w.mood ? 0.8 : 0, cheeks: false });
  mouth(b, w, f(0, 0.985, 0)[1], { wide: 0.31 * f.k, high: 0.1 * f.k, plain: "smile", lip: "lash", tongue: "tongue", inside: "mouth" });
  for (const x of [0.07, -0.07]) b.dot("nostril", [x * f.k, f(0, 1.13, 0)[1], b.front(x * f.k, f(0, 1.13, 0)[1], 0.5) - 0.003], 0.017, { soft: 0.005, dent: 0.01 });
  b.dot("blush", f(0.4, 1, 0.34), f.len([0.11, 0.08, 0.12]), { soft: 0.1, strength: 0.7, mirror: true });
  for (const [x, y, z, r] of [[0.2, 0.86, -0.38, 0.1], [-0.12, 0.66, -0.4, 0.12], [0.34, 0.52, -0.26, 0.08], [-0.3, 1.14, -0.3, 0.09], [0.54, 0.42, -0.12, 0.07]]) b.dot("spot", P(x, y, z), r, { soft: 0.015 });
  return {
    bareStraps: true, eye, f: frame(at, f.k, [0, 1.6, 0]), head: { at, rx: 0.3 * f.k, ry: 0.36 * f.k, r: 0.5 * f.k }, torso: { at: P(0, 0.6, -0.02), r: 0.4 * chub },
    neck: { y: P(0, 0.76, 0)[1], z: 0 }, wingRoot: [0.14, P(0, 0.72, 0)[1], -0.3 * chub], wingY: P(0, 0.72, 0)[1], capeLow: 0.14, packY: P(0, 0.62, 0)[1],
    hands, lean: 0.3, poleTop: 1.45, k: 0.82, between: 0.25, tailRoot: P(0, 0.45, -0.34),
  };
}
