// A bee: a big round head, a furry middle, a striped end with a sting, two feelers, four small
// arms and legs, and its own wings.
import { frame } from "./builder.js";
import { face, arms, foot } from "./limbs.js";

export function bee(b, w, { P, headK, chub, held }) {
  const c = b.recipe.colours;
  c.ring = w.colours.second ?? "#33241f";
  c.limb = "#3a2a26";
  b.bone("hips", undefined, P(0, 0.56, -0.2));
  b.bone("chest", "hips", P(0, 0.8, 0));
  b.bone("head", "chest", P(0, 1.02, 0.05));
  b.bone("leg", "hips", P(0.16, 0.5, -0.05), true);
  b.bone("foot", "leg", P(0.24, 0.07, 0.08), true);
  const at = P(0, 1.32, 0.08), f = frame(at, headK, [0, 1.32, 0.08]);
  b.ball("head", f(0, 1.32, 0.08), f.len([0.48, 0.43, 0.43]), "skin", { bone: "head" });
  b.ball("thorax", P(0, 0.83, 0), [0.27 * chub, 0.28, 0.25], "skin", { bone: "chest", blend: 0.08 });
  // The striped end hangs behind, its own round form.
  b.mesh("dome", { fine: 1.2 });
  const tip = [0, Math.max(P(0, 0.44, 0)[1], 0.43), -0.3];
  b.ball("abdomen", tip, [0.36 * chub, 0.34, 0.44], "skin", { mesh: "dome", bone: "hips", turn: [-28, 0, 0] });
  for (const dz of [-0.04, -0.27]) b.paint("ring", "box", { at: [0, tip[1], tip[2] + dz], size: [0.6, 0.6, 0.055], round: 0.01, turn: [-28, 0, 0] }, { mesh: "dome", soft: 0.006 });
  b.mesh("sting", { swept: true });
  const end = b.hit([0, tip[1] - 0.6 * 0.47, tip[2] - 0.6 * 0.88], [0, 0.47, 0.88], "dome") ?? [0, 0.25, -0.65];
  b.curve("sting", [[0, end[1] + 0.03, end[2] + 0.06], [0, end[1] - 0.03, end[2] - 0.07], [0, end[1] - 0.07, end[2] - 0.15]], [0.07, 0.04, 0.008], "ring", { mesh: "sting", bone: "hips" });
  foot(b, [0.22 * chub, 0.1], [0.095, 0.065, 0.12], "limb", { toes: 0 });
  b.limb("leg", P(0.14, 0.66, 0.04), [0.22 * chub, 0.08, 0.08], [0.065, 0.055], "limb", { bone: "leg", blend: 0.02, mirror: true });
  const hands = arms(b, held, { shoulder: P(0.2, 0.92, 0.06), rest: P(0.36, 0.72, 0.3), grip: P(0.56, 0.72, 0.3), r: [0.065, 0.052], hand: 0.075, colour: "limb", blend: 0.02 });
  b.dot("belly", f(0, 1.15, 0.45), f.len([0.24, 0.15, 0.2]), { soft: 0.02 });
  const [ex, ey] = f(0.2, 1.34, 0);
  const eye = face(b, w, { x: ex, y: ey, r: 0.125 * f.k, yaw: 16, mouthY: f(0, 1.12, 0)[1], wide: 0.085 * f.k, high: 0.065 * f.k, plain: "smile" });
  b.mesh("feelers", { swept: true });
  const base = b.top(0.16 * f.k, at[2], at[1] + 0.4 * f.k) - 0.05;
  const up = (dx, dy, dz) => [(0.16 + dx) * f.k, base + dy * f.k, at[2] + dz];
  b.curve("feeler", [up(0, 0, 0), up(0.05, 0.22, 0.02), up(0.16, 0.32, 0.07)], [0.028, 0.022, 0.02], "limb", { mesh: "feelers", mirror: true, bone: "head" });
  b.curve("feeler knob", [up(0.15, 0.31, 0.065), up(0.2, 0.35, 0.09)], [0.06, 0.06], "limb", { mesh: "feelers", mirror: true, bone: "head" });
  return {
    eye, f: frame(at, f.k, [0, 1.6, 0]), head: { at, rx: 0.46 * f.k, ry: 0.43 * f.k, r: 0.45 * f.k }, torso: { at: P(0, 0.82, 0), r: 0.26 * chub },
    neck: { y: P(0, 0.98, 0)[1], z: 0.02 }, wingRoot: [0.12, P(0, 0.93, 0)[1], -0.2], wingY: P(0, 0.93, 0)[1], capeLow: 0.2, packY: 0.8,
    hands, lean: 0.55, k: 0.75, between: 0.3,
  };
}
