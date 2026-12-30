// A fish: a tall oval that narrows to a fan of a tail, a sail on its back, two side fins, and two
// fins below that it stands on. No neck, arms or legs.
import { frame, rounded } from "./builder.js";
import { face, beside } from "./limbs.js";
import { deep, mix } from "./palette.js";

export function fish(b, w, { headK, chub, held }) {
  // No legs to stretch: only a great head lifts it off the floor.
  const P = (x, y, z) => [x * chub, y + Math.max(0, 0.57 * headK - 0.6), z];
  const c = b.recipe.colours;
  c.fin = w.colours.second ?? c.accent;
  c["fin bone"] = deep(c.fin, 0.22);
  c["scale mark"] = mix(c.skin, c.fin, 0.55);
  b.bone("hips", undefined, P(0, 0.61, -0.3));
  b.bone("chest", "hips", P(0, 0.66, 0));
  b.bone("head", "chest", P(0, 0.76, 0.2));
  b.bone("tail1", "hips", P(0, 0.63, -0.6));
  b.bone("fin", "chest", P(0.46, 0.47, 0.05), true);
  const at = P(0, 0.67, 0.04), f = frame(at, headK, [0, 0.86, 0.04]);
  b.ball("head", f(0, 0.86, 0.04), [0.5 * chub * f.k, 0.55 * f.k, 0.55 * f.k], "skin", { bone: "head" });
  const long = w.tail === "long" ? 1.25 : w.tail === "short" ? 0.75 : 1;
  b.limb("rear", P(0, 0.66, -0.15), P(0, 0.63, -0.72), [0.36 * chub, 0.12], "skin", { bone: "hips", blend: 0.18 });
  b.dot("belly", P(0, 0.23, 0.24), [0.42 * chub, 0.32, 0.5], { soft: 0.02 });
  b.mesh("fins", { look: "shiny", swept: true });
  const fin = (id, points, o = {}) => b.part(id, "sheet", { points: rounded(points), thick: 0.045, ...o.data }, "fin", { mesh: "fins", bone: o.bone ?? "chest", mirror: o.mirror });
  const rib = (points, r, bone = "chest", mirror = false) => b.curve("ray", points, r, "fin bone", { mesh: "fins", bone, mirror });
  // The tail: a fan with two points.
  const t = (y, z) => [0, P(0, y - 0.19, 0)[1], -0.68 - (z - 0.68) * long];
  fin("tail fin", [t(0.9, 0.66), t(1.13, 0.84), t(1.31, 1.04), t(1.38, 1.24), t(1.27, 1.33), t(1.07, 1.21), t(0.85, 1.07), t(0.63, 1.2), t(0.45, 1.29), t(0.33, 1.2), t(0.4, 1.0), t(0.54, 0.83), t(0.74, 0.66)], { bone: "tail1" });
  for (const [y, z] of [[1.3, 1.22], [0.83, 1.04], [0.38, 1.2]]) rib([t(0.82, 0.7), t((y + 0.82) / 2, (z + 0.7) / 2 + 0.03), t(y, z)], [0.038, 0.028, 0.01], "tail1");
  const top = (z) => b.top(0, z, 1.35) - 0.06;
  fin("back fin", [[0, top(0.16), 0.16], [0, top(0.04) + 0.24, -0.05], [0, top(-0.22) + 0.34, -0.34], [0, top(-0.4) + 0.24, -0.56], [0, top(-0.46), -0.46], [0, top(-0.2), -0.2]]);
  const side = b.hit([3, f(0, 0.66, 0)[1], 0], [-1, 0, 0])?.[0] ?? 0.46;
  const y = f(0, 0.68, 0)[1];
  const round = [[-0.05, 0.08, 0.1], [0.1, 0.13, 0.03], [0.25, 0.09, -0.09], [0.33, -0.02, -0.19], [0.3, -0.13, -0.22], [0.2, -0.17, -0.17], [0.08, -0.16, -0.07], [-0.06, -0.08, 0.06]];
  fin("side fin", round.map(([x, dy, z]) => [side + x, y + dy, z]), { bone: "fin", mirror: true });
  for (const [x, dy, z] of [[0.27, 0.04, -0.14], [0.28, -0.08, -0.19], [0.18, -0.12, -0.14]]) rib([[side - 0.02, y, 0.07], [side + x * 0.6, y + dy * 0.5 + 0.01, z * 0.5 + 0.02], [side + x, y + dy, z]], [0.026, 0.018, 0.008], "fin", true);
  // Two lower fins: flat fans spread on the floor under the chin, which it leans on.
  const x = 0.2 * chub;
  const root = Math.max(0.15, (b.hit([x, -1, 0.12], [0, 1, 0])?.[1] ?? 0.14) + 0.02);
  const fan = [[x, root, 0.2], [x + 0.14, 0.1, 0.42], [x + 0.3, 0.04, 0.52], [x + 0.42, 0.035, 0.42], [x + 0.44, 0.035, 0.24], [x + 0.34, 0.04, 0.08], [x + 0.16, 0.1, 0.05], [x, root + 0.01, 0.04]];
  fin("lower fin", fan, { bone: "fin", mirror: true });
  for (const [dx, z] of [[0.33, 0.47], [0.4, 0.31], [0.32, 0.14]]) rib([[x, root + 0.02, 0.12], [x + dx * 0.55, 0.11, (z + 0.12) / 2], [x + dx, 0.07, z]], [0.028, 0.02, 0.008], "fin", true);
  const [ex, ey] = f(0.22, 0.98, 0);
  const eye = face(b, w, { x: ex, y: ey, r: 0.15 * f.k, yaw: 20, browWeight: w.mood ? 0.8 : 0, mouthY: f(0, 0.66, 0)[1], wide: 0.12 * f.k, high: 0.09 * f.k, plain: "smile", lip: "lips" });
  c.lips = mix(c.skin, "#c2353c", 0.55);
  // A row of scale arcs on each flank.
  for (const [yy, z] of [[1.02, -0.2], [0.86, -0.12], [0.7, -0.2], [0.94, -0.42], [0.76, -0.42]].slice(0, 5)) {
    const on = (dy, dz) => {
      const p = b.hit([3, f(0, yy, 0)[1] + dy, z + dz], [-1, 0, 0]);
      return p ?? [0.3, f(0, yy, 0)[1] + dy, z + dz];
    };
    b.stroke("scale mark", [on(0.08, 0), on(0.045, -0.065), on(0, -0.08), on(-0.045, -0.065), on(-0.08, 0)], [0.004, 0.014, 0.016, 0.014, 0.004], { soft: 0.005, mirror: true, dent: 0.006 });
  }
  return {
    eye, f: frame(at, f.k, [0, 1.45, 0]), head: { at, rx: 0.34 * f.k, ry: 0.55 * f.k, r: 0.5 * f.k }, torso: { at: P(0, 0.61, -0.25), r: 0.36 * chub },
    neck: null, wingRoot: [0.14, f(0, 1.2, 0)[1], -0.22], wingY: f(0, 1.1, 0)[1], capeLow: 0.3, packY: 0.9,
    hands: beside(0.5 * chub * f.k, P(0, 0.62, 0)[1], 0.34), afloat: held.r || held.l, lean: 0.2, k: 0.9, between: 0.3,
  };
}
