// A robot: a box for a body and a box for a head with a dark screen face, jointed limbs, clamp
// hands, block feet, and a lamp on a stalk.
import { frame } from "./builder.js";
import { face } from "./limbs.js";
import { mix, deep } from "./palette.js";

export function robot(b, w, { P, headK, chub, held }) {
  const c = b.recipe.colours;
  c.screen = "#1c2740";
  c.joint = "#6c7689";
  c.lamp = w.colours.second ?? c.accent;
  c.iris = w.colours.eyes ?? "#22c8e8";
  Object.assign(c, { brow: "#9fe8ff", lash: deep(c.skin, 0.7), mouth: "#0c1224", tongue: "#f4808c", blush: mix("#ff6f6a", c.skin, 0.4), glint: "#9fe8ff" });
  b.recipe.meshes.body = { fine: 1.6, shade: 0.3, look: "shiny" };
  b.bone("hips", undefined, P(0, 0.56, 0));
  b.bone("chest", "hips", P(0, 0.82, 0));
  b.bone("head", "chest", P(0, 1.14, 0));
  b.bone("arm", "chest", P(0.4, 0.96, 0), true);
  b.bone("hand", "arm", P(0.6, 0.62, 0.14), true);
  b.bone("leg", "hips", P(0.19, 0.48, 0), true);
  b.bone("foot", "leg", P(0.21, 0.12, 0.06), true);
  const box = (id, at, size, round, colour, o) => b.part(id, "box", { at, size, round }, colour, o);
  box("trunk", P(0, 0.79, 0), [0.34 * chub, 0.29, 0.26 * chub], 0.13, "skin", { bone: "chest" });
  box("seat", P(0, 0.53, 0), [0.25 * chub, 0.09, 0.2], 0.07, "skin", { bone: "hips", blend: 0.03 });
  const at = P(0, 1.45, 0.01), f = frame(at, headK, [0, 1.45, 0.01]);
  b.part("neck", "limb", { from: P(0, 1.02, 0), to: f(0, 1.17, 0), r: [0.13, 0.13] }, "skin", { bone: "chest", blend: 0.02 });
  box("head", at, f.len([0.49, 0.35, 0.36]), 0.19 * f.k, "skin", { bone: "head" });
  b.part("ear bolt", "limb", { from: f(0.45, 1.43, 0), to: f(0.57, 1.43, 0), r: f.len([0.14, 0.12]) }, "skin", { bone: "head", blend: 0.015, mirror: true });
  b.paint("screen", "box", { at: f(0, 1.44, 0.36), size: f.len([0.39, 0.26, 0.2]), round: 0.13 * f.k }, { soft: 0.006 });
  b.paint("joint", "ball", { at: f(0.59, 1.43, 0), size: f.len([0.04, 0.09, 0.09]) }, { soft: 0.006, mirror: true });
  b.paint("belly", "box", { at: P(0, 0.79, 0.27), size: [0.21 * chub, 0.17, 0.12], round: 0.06 }, { soft: 0.006 });
  for (const [x, colour] of [[-0.09, "lamp"], [0, "glint"], [0.09, "joint"]]) b.dot(colour, [x, P(0, 0.73, 0)[1], b.front(x, P(0, 0.73, 0)[1], 0.26)], 0.034, { soft: 0.004, dent: 0.008 });
  b.stroke("joint", [P(-0.12, 0.85, 0.26), P(0.12, 0.85, 0.26)].map(([x, y]) => [x, y, b.front(x, y, 0.26)]), [0.014, 0.014], { soft: 0.004, dent: 0.01 });
  // Limbs: thin metal rods with a round joint at each end.
  b.mesh("joints", { look: "metal", fine: 1.4 });
  const jo = { mesh: "joints", mirror: true };
  b.limb("thigh", P(0.18, 0.5, 0), [0.2 * chub, 0.2, 0.02], [0.075, 0.075], "joint", { ...jo, bone: "leg" });
  box("sole", [0.22 * chub, 0.11, 0.07], [0.15, 0.11, 0.2], 0.08, "skin", { bone: "foot", mirror: true });
  const hands = {};
  for (const [key, side, holds] of [["r", -1, held.r], ["l", 1, held.l]]) {
    const s = (p) => [p[0] * side * chub, p[1], p[2]];
    const palm = s(holds ? P(0.68, 0.72, 0.3) : P(0.56, 0.56, 0.1));
    const o = { mesh: "joints", bone: "arm" }, elbow = s(P(0.55, 0.82, 0.03));
    b.limb("upper arm", s(P(0.32, 0.95, 0)), elbow, [0.07, 0.07], "joint", o);
    b.ball("elbow", elbow, 0.095, "joint", { ...o, blend: 0.01 });
    b.limb("lower arm", elbow, palm, [0.065, 0.08], "joint", { ...o, blend: 0.01 });
    b.ball("shoulder", s(P(0.37, 0.96, 0)), 0.12, "skin", { bone: "arm", blend: 0.01 });
    b.ball("wrist", palm, 0.1, "skin", { bone: "hand", blend: 0.01 });
    for (const dx of [0.075, -0.075]) b.curve("clamp", [[palm[0] + dx * 0.5, palm[1] - 0.04, palm[2]], [palm[0] + dx * 1.4, palm[1] - 0.13, palm[2] + 0.02], [palm[0] + dx * 0.6, palm[1] - 0.21, palm[2] + 0.03]], [0.05, 0.042, 0.022], "skin", { bone: "hand", blend: 0.01 });
    hands[key] = palm;
  }
  const [ex, ey] = f(0.17, 1.48, 0);
  const eye = face(b, w, { x: ex, y: ey, r: 0.115 * f.k, yaw: 8, browWeight: w.mood ? 0.8 : 0, cheeks: false, mouthY: f(0, 1.28, 0)[1], wide: 0.1 * f.k, high: 0.055 * f.k, plain: "smile", lip: "glint" });
  b.mesh("aerial", { look: "metal", swept: true });
  const top = at[1] + 0.34 * f.k;
  b.curve("aerial", [[0, top - 0.03, 0], [0.02, top + 0.15, 0], [0.07, top + 0.23, 0]], [0.03, 0.026, 0.022], "joint", { mesh: "aerial", bone: "head" });
  b.mesh("lamp", { look: "glow" });
  if (!w.hat && !w.crown) b.ball("lamp", [0.08, top + 0.27, 0], 0.085, "lamp", { mesh: "lamp", bone: "head" });
  return {
    eye, f: frame(at, f.k, [0, 1.6, 0]), head: { at, rx: 0.47 * f.k, ry: 0.36 * f.k, r: 0.46 * f.k }, torso: { at: P(0, 0.79, 0), r: 0.34 * chub },
    neck: { y: P(0, 1.08, 0)[1], z: 0 }, wingRoot: [0.14, P(0, 0.9, 0)[1], -0.24 * chub], wingY: P(0, 0.93, 0)[1], capeLow: 0.22, packY: P(0, 0.82, 0)[1],
    hands, k: 0.9, between: 0.32, tailRoot: P(0, 0.55, -0.22),
  };
}
