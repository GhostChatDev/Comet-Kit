// A penguin: one tall egg from feet to crown, a white front that runs up round the eyes, a beak,
// two flat flippers and two broad feet.
import { frame } from "./builder.js";
import { face, foot } from "./limbs.js";

export function penguin(b, w, { P, headK, chub, held }) {
  b.recipe.colours.beak = w.colours.beak ?? "#f8a826";
  b.bone("hips", undefined, P(0, 0.5, 0));
  b.bone("chest", "hips", P(0, 0.85, 0));
  b.bone("head", "chest", P(0, 1.15, 0));
  b.bone("arm", "chest", P(0.38, 0.95, 0), true);
  b.bone("hand", "arm", P(0.6, 0.6, 0.06), true);
  b.bone("leg", "hips", P(0.19, 0.3, 0), true);
  b.bone("foot", "leg", P(0.22, 0.07, 0.08), true);
  b.ball("belly", [0, Math.max(P(0, 0.62, 0)[1], 0.56), 0], [0.47 * chub, 0.54, 0.43 * chub], "skin", { bone: "hips" });
  const at = P(0, 1.27, 0.02), f = frame(at, headK, [0, 1.27, 0.02]);
  b.ball("head", f(0, 1.27, 0.02), f.len([0.42, 0.4, 0.39]), "skin", { bone: "head", blend: 0.3 });
  b.dot("belly", P(0, 0.6, 0.36), [0.35 * chub, 0.52, 0.3], { soft: 0.008 });
  b.dot("belly", f(0.13, 1.33, 0.36), f.len([0.19, 0.2, 0.2]), { soft: 0.008, mirror: true });
  b.dot("belly", f(0, 1.14, 0.36), f.len([0.24, 0.15, 0.2]), { soft: 0.008 });
  const [ex, ey] = f(0.15, 1.36, 0);
  const eye = face(b, w, { x: ex, y: ey, r: 0.105 * f.k, yaw: 14, browWeight: 0.7 });
  b.mesh("beak", { look: "shiny", swept: true });
  const y = f(0, 1.2, 0)[1], z = b.front(0, y, 0.4);
  b.curve("beak", [[0, y + 0.01, z - 0.07], [0, y, z + 0.11 * f.k], [0, y - 0.04, z + 0.21 * f.k]], f.len([0.11, 0.065, 0.01]), "beak", { mesh: "beak", bone: "head" });
  b.curve("lower beak", [[0, y - 0.045 * f.k, z - 0.07], [0, y - 0.052 * f.k, z + 0.13 * f.k]], f.len([0.065, 0.016]), "beak", { mesh: "beak", bone: "head", flat: 0.6 });
  // Flippers: flat and tapered; one that holds something is lifted out to it.
  b.mesh("flippers", { swept: true });
  const palm = (side, holds) => {
    const to = holds ? [0.74 * chub, P(0, 0.72, 0)[1], 0.24] : [0.6 * chub, P(0, 0.52, 0)[1], 0.05];
    const s = (p) => [p[0] * side, p[1], p[2]];
    const mid = holds ? [0.62 * chub, P(0, 0.84, 0)[1], 0.12] : [0.57 * chub, P(0, 0.76, 0)[1], 0.01];
    b.curve("flipper", [s(P(0.33, 0.97, -0.02)), s(mid), s(to)], [0.1, 0.13, holds ? 0.085 : 0.02], "skin", { mesh: "flippers", bone: "arm", flat: holds ? 0.8 : 0.34 });
    return s(to);
  };
  const hands = { r: palm(-1, held.r), l: palm(1, held.l) };
  b.mesh("feet", { look: "shiny", fine: 1.4 });
  b.limb("leg", P(0.19, 0.3, 0), [0.22 * chub, 0.09, 0.05], [0.085, 0.075], "beak", { mesh: "feet", mirror: true, bone: "leg" });
  foot(b, [0.22 * chub, 0.11], [0.15, 0.07, 0.19], "beak", { toes: 3, mesh: "feet" });
  b.mesh("tail feathers", { swept: true });
  b.curve("tail", [P(0, 0.34, -0.32), P(0, 0.26, -0.5), P(0, 0.26, -0.64)], [0.12, 0.09, 0.012], "skin", { mesh: "tail feathers", flat: 0.45, bone: "hips" });
  return {
    eye, f: frame(at, f.k, [0, 1.6, 0]), head: { at, rx: 0.4 * f.k, ry: 0.4 * f.k, r: 0.4 * f.k }, torso: { at: P(0, 0.7, 0), r: 0.45 * chub },
    neck: { y: P(0, 1.02, 0)[1], z: 0 }, wingRoot: [0.14, P(0, 0.92, 0)[1], -0.36 * chub], wingY: P(0, 0.92, 0)[1], capeLow: 0.22, packY: P(0, 0.75, 0)[1],
    hands, k: 0.85, between: 0.34, tailRoot: P(0, 0.4, -0.38),
  };
}
