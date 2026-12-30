// A mushroom: a thick stalk with a face, under a wide spotted cap with pale gills, on two small
// feet. The cap is its own form.
import { frame } from "./builder.js";
import { face, arms, foot } from "./limbs.js";
import { mix, deep } from "./palette.js";

export function mushroom(b, w, { P, headK, chub, held, rand }) {
  const c = b.recipe.colours;
  c.cap = w.colours.main ?? c.skin;
  c.skin = w.colours.skin ?? "#f6e3c0";
  c.gill = mix(c.skin, "#c98f62", 0.35);
  c["cap dot"] = w.colours.second ?? "#fff6e4";
  Object.assign(c, { brow: deep(c.skin, 0.65), lash: deep(c.skin, 0.75), blush: mix("#ff6f6a", c.skin, 0.3), dark: deep(c.cap, 0.4) });
  b.bone("hips", undefined, P(0, 0.35, 0));
  b.bone("chest", "hips", P(0, 0.62, 0));
  b.bone("head", "chest", P(0, 0.9, 0));
  b.bone("leg", "hips", P(0.17, 0.3, 0), true);
  b.bone("foot", "leg", P(0.2, 0.08, 0.06), true);
  b.limb("stalk", [0, Math.max(P(0, 0.4, 0)[1], 0.39 * chub + 0.03), 0], P(0, 1.08, 0), [0.39 * chub, 0.32 * chub], "skin", { bone: "chest" });
  foot(b, [0.2 * chub, 0.09], [0.15, 0.1, 0.19], "skin", { toes: 0 });
  b.limb("leg", P(0.15, 0.42, 0), [0.2 * chub, 0.12, 0.06], [0.14, 0.12], "skin", { bone: "leg", blend: 0.06, mirror: true });
  const hands = arms(b, held, { shoulder: P(0.3, 0.74, 0.04), rest: P(0.53, 0.53, 0.14), grip: P(0.66, 0.6, 0.28), r: [0.095, 0.078], hand: 0.095 });
  const at = P(0, 1.36, -0.03), f = frame(at, headK, [0, 1.36, -0.03]);
  b.mesh("dome", { look: "shiny", fine: 1.1 });
  const o = { mesh: "dome", bone: "head" };
  b.ball("cap", at, f.len([0.8 * Math.sqrt(chub), 0.47, 0.76 * Math.sqrt(chub)]), "cap", o);
  b.part("under cap", "box", { at: [0, at[1] - 0.66 * f.k, at[2]], size: f.len([1, 0.5, 1]), round: 0.03 }, undefined, { ...o, cut: true, blend: 0.1 * f.k });
  b.paint("gill", "box", { at: [0, at[1] - 0.63 * f.k, at[2]], size: f.len([1, 0.5, 1]), round: 0.05 }, { mesh: "dome", soft: 0.02 });
  // Dots spread over the top; another seed moves them.
  const turn = rand() * 6;
  [[0, 1.5, 0.17], [0.9, 0.62, 0.15], [-0.95, 0.55, 0.13], [2.2, 0.8, 0.12], [-2.3, 0.45, 0.16], [3.14, 0.9, 0.11], [0.2, 0.42, 0.09], [1.75, 0.22, 0.09], [-1.6, 0.15, 0.08]].forEach(([a, up, r], i) => {
    const way = w.seed ? a + turn * (i ? 1 : 0) : a;
    const p = b.out(at, [Math.sin(way) * Math.cos(up), Math.sin(up), Math.cos(way) * Math.cos(up)], "dome");
    b.dot("cap dot", p, r * f.k, { mesh: "dome", soft: 0.008 });
  });
  const [ex, ey] = P(0.16, 0.8, 0);
  const eye = face(b, w, { x: ex, y: ey, r: 0.115 * headK, yaw: 16, mouthY: P(0, 0.58, 0)[1], wide: 0.1 * headK, high: 0.08 * headK, plain: "smile" });
  return {
    bareStraps: true, eye, f: frame(at, f.k, [0, 1.6, 0]), head: { at, rx: 0.5 * f.k, ry: 0.47 * f.k, r: 0.66 * f.k }, torso: { at: P(0, 0.62, 0), r: 0.36 * chub }, cover: "dome",
    neck: { y: P(0, 0.47, 0)[1], z: 0 }, wingRoot: [0.14, P(0, 0.75, 0)[1], -0.3 * chub], wingY: P(0, 0.74, 0)[1], capeLow: 0.14, packY: P(0, 0.62, 0)[1],
    hands, lean: 0.5, poleTop: 1.2, k: 0.8, between: 0.34, hornK: 0.9 * f.k,
  };
}
