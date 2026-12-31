// An alien: a great head that widens upward with three eyes, two feelers with lights, a small
// body, long thin arms with three fingers, and thin legs on wide feet.
import { frame } from "./builder.js";
import { face, arms, foot } from "./limbs.js";
import { mix } from "./palette.js";

export function alien(b, w, { P, headK, chub, held }) {
  const c = b.recipe.colours;
  c.blush = "#ff5c8a";
  c.iris = w.colours.eyes ?? "#7a3fd0";
  c.glow = w.colours.second ?? "#ffe25a";
  c.mark = mix(c.skin, "#1d5a3a", 0.35);
  b.bone("hips", undefined, P(0, 0.52, 0));
  b.bone("chest", "hips", P(0, 0.74, 0));
  b.bone("head", "chest", P(0, 1, 0));
  b.bone("leg", "hips", P(0.12, 0.46, 0), true);
  b.bone("foot", "leg", P(0.2, 0.07, 0.08), true);
  b.ball("trunk", P(0, 0.68, 0), [0.23 * chub, 0.3, 0.2 * chub], "skin", { bone: "chest" });
  b.limb("neck", P(0, 0.85, 0), P(0, 1.1, 0.02), [0.1, 0.1], "skin", { bone: "chest", blend: 0.06 });
  b.limb("leg", P(0.11, 0.52, 0), [0.19 * chub, 0.1, 0.03], [0.09, 0.07], "skin", { bone: "leg", blend: 0.05, mirror: true });
  foot(b, [0.2 * chub, 0.09], [0.11, 0.07, 0.15], "skin", { toes: 3, spread: 0.85, long: 1.05 });
  const hands = arms(b, held, { shoulder: P(0.18, 0.82, 0), rest: P(0.48, 0.45, 0.12), grip: P(0.62, 0.65, 0.3), r: [0.068, 0.052], hand: 0.075, fingers: 3, bend: 0.09, blend: 0.03 });
  const at = P(0, 1.45, 0.02), f = frame(at, headK, [0, 1.45, 0.02]);
  b.ball("head", f(0, 1.53, 0.0), f.len([0.6, 0.43, 0.45]), "skin", { bone: "head" });
  b.ball("jaw", f(0, 1.27, 0.08), f.len([0.34, 0.26, 0.32]), "skin", { bone: "head", blend: 0.24 * f.k });
  const [ex, ey] = f(0.24, 1.43, 0);
  const eye = face(b, w, { x: ex, y: ey, r: 0.15 * f.k, yaw: 20, browWeight: w.mood ? 0.8 : 0, mouthY: f(0, 1.17, 0)[1], wide: 0.085 * f.k, high: 0.06 * f.k, plain: "smile" });
  if (!eye.one) {
    const y = f(0, 1.72, 0)[1], r = eye.r * 0.7;
    b.recipe.eyes.push({ id: "eye 3", mesh: "body", at: [0, y, b.front(0, y, 0.4) - r * 0.42].map((v) => Math.round(v * 1000) / 1000), r: Math.round(r * 1000) / 1000, iris: "iris", pupil: "round", lash: "lash", size: 0.87, open: w.mood === "sleepy" ? 14 : 48, tilt: 0, yaw: 0, thick: 0.1, bone: "head" });
  }
  b.mesh("feelers", { swept: true });
  b.mesh("lights", { look: "glow" });
  const base = b.top(0.3 * f.k, at[2], at[1] + 0.4 * f.k) - 0.06;
  const up = (x, dy) => [x * f.k, base + dy * f.k, at[2]];
  b.curve("feeler", [up(0.3, 0), up(0.42, 0.24), up(0.58, 0.32)], [0.045, 0.03, 0.026], "skin", { mesh: "feelers", mirror: true, bone: "head" });
  b.ball("light", up(0.61, 0.33), 0.085 * f.k, "glow", { mesh: "lights", mirror: true, bone: "head" });
  for (const [x, y, z, r] of [[0.34, 1.82, 0.22, 0.05], [0.45, 1.72, 0.2, 0.033], [-0.3, 1.78, -0.28, 0.08], [0.18, 1.62, -0.42, 0.1], [-0.48, 1.55, -0.14, 0.06]]) {
    b.dot("mark", b.out(at, [x, y - 1.45, z]), r * f.k, { soft: 0.012 });
  }
  return {
    eye, f: frame(at, f.k, [0, 1.6, 0]), head: { at: f(0, 1.52, 0), rx: 0.56 * f.k, ry: 0.43 * f.k, r: 0.55 * f.k }, torso: { at: P(0, 0.7, 0), r: 0.23 * chub },
    neck: { y: P(0, 0.9, 0)[1], z: 0 }, wingRoot: [0.11, P(0, 0.82, 0)[1], -0.17], wingY: P(0, 0.82, 0)[1], capeLow: 0.14, packY: P(0, 0.72, 0)[1],
    hands, lean: 0.6, k: 0.8, between: 0.26, tailRoot: P(0, 0.52, -0.16),
  };
}
