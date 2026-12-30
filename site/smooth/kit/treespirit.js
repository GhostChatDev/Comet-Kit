// A tree spirit: a trunk with a face, roots spread on the floor for feet, two boughs for arms
// with twig fingers, and a crown of leaves with a few blossoms.
import { frame } from "./builder.js";
import { face } from "./limbs.js";
import { mix, deep } from "./palette.js";

const { sin, cos } = Math;

export function treeSpirit(b, w, { P, headK, chub, held, rand }) {
  const c = b.recipe.colours;
  c.leaf = w.colours.leaves ?? w.colours.main ?? c.skin;
  c["leaf light"] = mix(c.leaf, "#f4ff9a", 0.3);
  c["leaf deep"] = deep(c.leaf, 0.2);
  c.skin = w.colours.skin ?? w.colours.bark ?? "#a8733f";
  c.blossom = w.colours.second ?? "#f58ab8";
  Object.assign(c, { brow: deep(c.skin, 0.55), lash: deep(c.skin, 0.75), blush: mix("#ff6f6a", c.skin, 0.35), dark: deep(c.skin, 0.4), grain: deep(c.skin, 0.28) });
  b.recipe.meshes.body = { fine: 1.6, shade: 0.35, pattern: { name: "folds", size: 0.16, depth: 0.008, clear: [{ at: [0, 1.0, 0.36], r: 0.3, soft: 0.15 }] } };
  b.bone("hips", undefined, P(0, 0.45, 0));
  b.bone("chest", "hips", P(0, 0.8, 0));
  b.bone("head", "chest", P(0, 1.1, 0));
  b.bone("leg", "hips", P(0.2, 0.35, 0), true);
  b.bone("foot", "leg", P(0.38, 0.06, 0.2), true);
  b.bone("arm", "chest", P(0.28, 0.95, 0), true);
  b.bone("hand", "arm", P(0.66, 0.76, 0.2), true);
  b.limb("trunk", P(0, 0.42, 0), P(0, 1.32, 0), [0.34 * chub, 0.29 * chub], "skin", { bone: "chest" });
  b.limb("leg", P(0.14, 0.52, 0), [0.25 * chub, 0.14, 0.05], [0.18, 0.13], "skin", { bone: "leg", blend: 0.1, mirror: true });
  for (const [x, z] of [[0.55, 0.26], [0.3, 0.42], [0.5, -0.24]]) b.curve("root", [[0.23 * chub, 0.2, 0.03], [(0.23 + x) / 2 * chub, 0.085, z * 0.6], [x * chub, 0.04, z]], [0.11, 0.07, 0.035], "skin", { bone: "foot", blend: 0.05, mirror: true });
  const hands = {};
  for (const [key, side, holds] of [["r", -1, held.r], ["l", 1, held.l]]) {
    const s = (x, y, z) => [x * side * chub, P(0, y, 0)[1], z];
    const palm = holds ? s(0.7, 0.74, 0.3) : s(0.66, 0.72, 0.16);
    b.curve("bough", [s(0.24, 0.93, 0), s(0.5, 0.92, 0.06), palm], [0.12, 0.085, 0.065], "skin", { bone: "arm", blend: 0.06 });
    b.ball("knot", palm, 0.09, "skin", { bone: "hand", blend: 0.04 });
    for (const [dx, dy, dz] of [[0.13, -0.08, 0.05], [0.14, 0.05, 0.02], [0.04, -0.14, 0.08]]) {
      b.limb("twig", palm, [palm[0] + dx * side, palm[1] + dy, palm[2] + dz], [0.045, 0.028], "skin", { bone: "hand", blend: 0.02 });
    }
    b.curve("sprig", [s(0.46, 0.93, 0.04), s(0.53, 1.07, 0.03)], [0.04, 0.025], "skin", { bone: "arm", blend: 0.02 });
    b.ball("sprig leaf", s(0.55, 1.11, 0.03), [0.085, 0.07, 0.05], "leaf", { bone: "arm", blend: 0.01 });
    hands[key] = palm;
  }
  const at = P(0, 1.56, -0.04), f = frame(at, headK, [0, 1.56, -0.04]);
  b.mesh("dome", { look: "soft", fine: 1.0 });
  const clumps = [[0, 1.68, -0.08, 0.38], [0.36, 1.52, -0.02, 0.29], [-0.36, 1.52, -0.02, 0.29], [0.2, 1.46, 0.14, 0.2], [-0.2, 1.46, 0.14, 0.2], [0.22, 1.74, 0.06, 0.24], [-0.24, 1.72, -0.12, 0.26], [0, 1.48, -0.34, 0.34], [0, 1.88, -0.04, 0.22], [0.47, 1.68, -0.1, 0.17], [-0.47, 1.66, -0.06, 0.17], [0.12, 1.92, 0.08, 0.14], [-0.2, 1.88, -0.2, 0.17], [0.36, 1.82, -0.2, 0.17], [0.42, 1.42, -0.22, 0.17], [-0.42, 1.42, -0.22, 0.17]];
  clumps.forEach(([x, y, z, r], i) => {
    const wob = w.seed ? 0.85 + rand() * 0.3 : 1;
    b.ball("clump", f(x, y, z), f.len(r * wob), "leaf", { mesh: "dome", bone: "head", blend: 0.04 });
    if (i % 2) b.dot("leaf light", f(x * 1.2, y + r * 0.7, z + r * 0.3), f.len(r * 0.55), { mesh: "dome", soft: 0.04 });
    else b.dot("leaf deep", f(x * 1.2, y - r * 0.6, z + r * 0.4), f.len(r * 0.45), { mesh: "dome", soft: 0.04 });
  });
  b.mesh("leaves", { swept: true });
  const toward = (a, up) => [sin(a) * cos(up), sin(up), cos(a) * cos(up)];
  // Single leaves stand out all round, so that the crown is leaves and not a row of balls.
  for (let i = 0; i < 20; i += 1) {
    const a = i * 2.4 + (w.seed ? rand() : 0), up = -0.15 + ((i * 0.618) % 1) * 1.45;
    const way = toward(a, up), p = b.out(at, way, "dome");
    const along = [cos(a) * 0.85 + way[0] * 0.5, way[1] * 0.5 + 0.2, -sin(a) * 0.85 + way[2] * 0.5];
    const across = [way[1] * along[2] - way[2] * along[1], way[2] * along[0] - way[0] * along[2], way[0] * along[1] - way[1] * along[0]];
    const q = (far, wide) => p.map((v, k) => v - way[k] * 0.025 + along[k] * far + across[k] * wide);
    b.part("leaf", "sheet", { points: [q(-0.02, 0), q(0.05, 0.09), q(0.15, 0.07), q(0.23, 0), q(0.15, -0.07), q(0.05, -0.09)], thick: 0.032 }, i % 3 ? "leaf" : "leaf light", { mesh: "leaves", bone: "head" });
  }
  b.mesh("blossoms", { swept: true });
  c.gold = "#ffc93c";
  for (const [a, up] of [[0.55, 0.45], [-0.8, 0.25], [-0.2, 0.95], [2.4, 0.5], [1.5, 0.75]]) {
    const way = toward(a, up), p = b.out(at, way, "dome");
    const side = [cos(a), 0, -sin(a)], high = [-sin(a) * sin(up), cos(up), -cos(a) * sin(up)];
    const q = (u, v, far) => p.map((c2, k) => c2 + side[k] * u + high[k] * v + way[k] * far);
    const petals = [...Array(10).keys()].map((n) => {
      const t = (n / 10) * 2 * Math.PI, r = n % 2 ? 0.055 : 0.13;
      return q(cos(t) * r, sin(t) * r, 0.035);
    });
    b.part("flower", "sheet", { points: petals, thick: 0.045 }, "blossom", { mesh: "blossoms", bone: "head" });
    b.curve("heart", [q(0, 0, 0.03), q(0, 0, 0.07)], [0.038, 0.032], "gold", { mesh: "blossoms", bone: "head" });
  }
  for (const x of [-0.19, 0.22]) b.stroke("grain", [P(x, 0.66, 0.34), P(x * 1.15, 0.5, 0.36), P(x * 0.95, 0.34, 0.3)], [0.004, 0.012, 0.004], { soft: 0.004, dent: 0.012 });
  const [ex, ey] = P(0.14, 1.04, 0);
  const eye = face(b, w, { x: ex, y: ey, r: 0.1 * headK, yaw: 16, browWeight: 1.1, mouthY: P(0, 0.83, 0)[1], wide: 0.11 * headK, high: 0.08 * headK, plain: "smile" });
  return {
    bareStraps: true, eye, f: frame(at, f.k, [0, 1.6, 0]), head: { at, rx: 0.42 * f.k, ry: 0.52 * f.k, r: 0.55 * f.k }, torso: { at: P(0, 0.72, 0), r: 0.32 * chub }, cover: "dome",
    neck: { y: P(0, 0.72, 0)[1], z: 0 }, wingRoot: [0.14, P(0, 0.95, 0)[1], -0.28 * chub], wingY: P(0, 0.95, 0)[1], capeLow: 0.2, packY: P(0, 0.8, 0)[1],
    hands, lean: 0.4, poleTop: 1.3, k: 0.85, between: 0.3,
  };
}
