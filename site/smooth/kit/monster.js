// A monster: one big shaggy ball that is head and body, long arms that nearly touch the floor,
// short legs with claws, a wide mouth with fangs and a mop on top.
import { frame } from "./builder.js";
import { face, arms, foot } from "./limbs.js";
import { mix, deep } from "./palette.js";

export function monster(b, w, { P, headK, chub, held, rand }) {
  const c = b.recipe.colours;
  c.patch = w.colours.second ?? deep(c.skin, 0.22);
  b.recipe.meshes.body = { fine: 1.6, shade: 0.35, look: "fur" };
  b.bone("hips", undefined, P(0, 0.55, 0));
  b.bone("chest", "hips", P(0, 0.85, 0));
  b.bone("head", "chest", P(0, 1.15, 0));
  b.bone("leg", "hips", P(0.3, 0.45, 0), true);
  b.bone("foot", "leg", P(0.34, 0.1, 0.1), true);
  const at = P(0, 1.12, 0.0);
  b.ball("trunk", P(0, 0.86, -0.02), [0.62 * chub, 0.62, 0.52 * chub], "skin", { bone: "chest" });
  b.ball("crown of it", at, [0.52 * chub * headK, 0.5 * headK, 0.45 * headK], "skin", { bone: "head", blend: 0.3 });
  b.limb("leg", P(0.28, 0.55, 0), [0.34 * chub, 0.19, 0.04], [0.21, 0.17], "skin", { bone: "leg", blend: 0.1, mirror: true });
  foot(b, [0.35 * chub, 0.14], [0.2, 0.152, 0.24], "skin", { toes: 3, long: 0.85 });
  b.mesh("claws", { look: "shiny", swept: true });
  for (const i of [-1, 0, 1]) {
    const a = i * 0.75, x = 0.35 * chub + Math.sin(a) * 0.17, z = 0.14 + Math.cos(a) * 0.205;
    b.cone("claw", [x, 0.09, z + 0.03], [x + Math.sin(a) * 0.09, 0.045, z + 0.03 + Math.cos(a) * 0.1], 0.04, "claw", { mesh: "claws", mirror: true, bone: "foot" });
  }
  const hands = arms(b, held, { shoulder: P(0.52, 1.02, 0), rest: P(0.82, 0.42, 0.18), grip: P(0.88, 0.68, 0.34), r: [0.16, 0.12], hand: 0.14, fingers: 3, bend: 0.12, blend: 0.1 });
  b.dot("belly", P(0, 0.62, 0.45), [0.38 * chub, 0.3, 0.3], { soft: 0.02 });
  // Tufts: a mop on top and fur at the cheeks.
  const lean = w.seed ? (rand() - 0.5) * 0.3 : 0;
  const top = b.top(0, 0, at[1] + 0.45) - 0.07;
  if (!w.hat && !w.crown) {
    for (const [x, high, tip] of [[0, 0.3, 0.1], [0.14, 0.22, 0.28], [-0.14, 0.22, -0.28]]) {
      b.curve("mop", [[x * 0.6, top - 0.02, 0.02], [x, top + high * 0.7, 0.05], [x + tip * 0.6 + lean, top + high, 0.1]], [0.11, 0.07, 0.015], "skin", { bone: "head", blend: 0.06 });
    }
  }
  for (const [y, far] of [[0.95, 0.13], [0.74, 0.11]]) {
    const x = b.hit([3, P(0, y, 0)[1], 0], [-1, 0, 0])?.[0] ?? 0.6;
    b.cone("tuft", [x - 0.1, P(0, y, 0)[1], -0.12], [x + far, P(0, y - 0.1, 0)[1], -0.2], 0.11, "skin", { bone: "chest", blend: 0.07, mirror: true });
  }
  for (const [x, y, z, r] of [[0.3, 1.45, -0.2, 0.13], [-0.4, 0.95, -0.34, 0.17], [0.3, 0.7, -0.42, 0.14], [-0.2, 1.4, -0.3, 0.09], [-0.5, 1.2, 0.05, 0.09], [0.55, 0.9, -0.1, 0.1]]) {
    b.dot("patch", b.out(P(0, 0.95, 0), [x, y - 0.95, z]), r, { soft: 0.015 });
  }
  const [ex, ey] = P(0.21, 1.22, 0);
  const eye = face(b, w, { x: ex, y: ey, r: 0.14 * headK, yaw: 14, browWeight: 1.3, cheeks: false, mouthY: P(0, 0.93, 0)[1], wide: 0.3 * headK, high: 0.17 * headK, plain: "big smile", fangs: true, teeth: 1 });
  return {
    bareStraps: true, eye, f: frame(at, headK, [0, 1.6, 0]), head: { at, rx: 0.48 * chub * headK, ry: 0.5 * headK, r: 0.55 * headK }, torso: { at: P(0, 0.85, -0.02), r: 0.6 * chub },
    neck: null, wingRoot: [0.18, P(0, 1.1, 0)[1], -0.44 * chub], wingY: P(0, 1.1, 0)[1], capeLow: 0.2, packY: P(0, 0.9, 0)[1],
    hands, lean: 0.4, k: 1, between: 0.34, tailRoot: P(0, 0.6, -0.45),
  };
}
