// The animal on four legs: a long body carried level, the same heads, its own feet and tail root.
import { frame } from "./builder.js";

export function fourBody(b, { legK, chub }) {
  const lift = 0.36 * (legK - 1);
  const p = (x, y, z) => [x * chub, y + (y > 0.3 ? lift : y > 0.15 ? lift * ((y - 0.15) / 0.15) : 0), z];
  b.recipe.plan = "four";
  b.bone("hips", undefined, p(0, 0.66, -0.35));
  b.bone("chest", "hips", p(0, 0.7, 0.18));
  b.bone("head", "chest", p(0, 1.05, 0.4));
  b.bone("arm", "chest", p(0.2, 0.62, 0.24), true);
  b.bone("hand", "arm", p(0.22, 0.14, 0.3), true);
  b.bone("leg", "hips", p(0.21, 0.62, -0.38), true);
  b.bone("foot", "leg", p(0.23, 0.14, -0.38), true);
  b.limb("back", p(0, 0.66, -0.4), p(0, 0.69, 0.18), [0.29 * chub, 0.31 * chub], "skin", { bone: "hips" });
  b.ball("chest", p(0, 0.68, 0.17), [0.32 * chub, 0.33, 0.3], "skin", { blend: 0.12, bone: "chest" });
  b.limb("neck", p(0, 0.76, 0.28), p(0, 1.12, 0.48), [0.22 * chub, 0.2 * chub], "skin", { blend: 0.14, bone: "chest" });
  b.ball("haunch", p(0.17, 0.62, -0.36), [0.17 * chub, 0.24, 0.23], "skin", { blend: 0.09, mirror: true, bone: "leg" });
  for (const [bone, paw, z, top] of [["arm", "hand", 0.26, 0.6], ["leg", "foot", -0.38, 0.52]]) {
    b.limb(bone, p(0.19, top, z - 0.02), p(0.22, 0.14, z + 0.01), [0.13 * chub, 0.095 * chub], "skin", { blend: 0.07, mirror: true, bone });
    b.ball("paw", p(0.225, 0.095, z + 0.05), [0.125 * chub, 0.095, 0.15], "skin", { blend: 0.05, mirror: true, bone: paw });
    for (const x of [0.185, 0.265]) b.ball("toe", p(x, 0.058, z + 0.17), [0.05, 0.055, 0.058], "skin", { blend: 0.012, mirror: true, bone: paw });
    b.dot("belly", p(0.225, 0.02, z + 0.14), [0.16, 0.11, 0.14], { soft: 0.012, mirror: true });
  }
  b.dot("belly", p(0, 0.52, 0.34), [0.24 * chub, 0.25, 0.2], { soft: 0.012 });
  b.dot("belly", p(0, 0.38, -0.08), [0.24 * chub, 0.13, 0.42], { soft: 0.015 });
  const top = (x, z) => [x, b.top(x, z, 0.9) - 0.03, z];
  return {
    S: p, frame: (headK) => frame([0, 1.24 + lift + (headK - 1) * 0.2, 0.55], 0.82 * headK, [0, 1.52, 0]),
    torso: { at: p(0, 0.68, -0.15), r: 0.3 * chub }, belly: null,
    neck: { y: 0.91 + lift, z: 0.37, axis: [0, 0.9, 0.45] },
    wingRoot: () => top(0.14 * chub, 0.05), packY: 0.92 + lift, packTop: () => top(0, -0.18),
    hands: { r: p(-0.225, 0.1, 0.31), l: p(0.225, 0.1, 0.31) }, tailRoot: p(0, 0.72, -0.6), k: 0.82, fourLegs: true,
  };
}

/** A cloth over the back, for an animal whose back is level. */
export function blanket(b, lift = 0) {
  b.mesh("cape", { look: "soft", swept: true, pattern: { name: "folds", size: 0.22, depth: 0.012 } });
  const y = (x, z) => b.top(x, z, 0.95 + lift) + 0.035;
  const row = (x, z) => [x, y(Math.sign(x) * Math.min(Math.abs(x), 0.22), z), z];
  const points = [row(-0.2, 0.14), row(0.2, 0.14), [0.42, 0.56 + lift, 0.02], [0.44, 0.52 + lift, -0.36], row(0.18, -0.52), row(-0.18, -0.52), [-0.44, 0.52 + lift, -0.36], [-0.42, 0.56 + lift, 0.02]];
  b.part("cape", "sheet", { points, thick: 0.035, through: true, hub: [0, y(0, -0.18) + 0.015, -0.18] }, "cape", { mesh: "cape", bone: "chest" });
}
