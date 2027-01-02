// The wizard and the monk: long robes and wide sleeves.
import { disc } from "./wear.js";
import { fist, hand } from "./hero-body.js";
import { pair } from "./kit.js";
import { STURDY, colours, manHead, neck, fists, trunkOf, grip, armHold, holdBoth, held, add, under } from "./medieval-kit.js";
import { gown, hose, shirt, belt, boots, bells, mantle, robeBones, star, cord, pouch } from "./medieval-wear.js";
import { flowing, beard, ring } from "./medieval-hair.js";
import { pointed, hood } from "./medieval-hats.js";
import { staff } from "./medieval-arms.js";
import { flask, book, ball } from "./medieval-goods.js";

export function wizard() {
  const F = STURDY, { joints: J, spine: Y, head: H } = F, out = [], put = (...l) => out.push(...l.flat()), T = trunkOf(1.04, 1.08), hold = holdBoth(armHold("r", { bend: 80, out: 11 }));
  put(manHead(H, { frown: 0.4, brow: 1.8, wide: 0.95 }), neck(0.95), under(H, flowing(H, { long: 0.15 }), 0.9), beard(H, { long: 1.15 }), pointed(H, { colour: "robe", band: "gold", buckle: "crystal" }));
  put(shirt(Y, T, "robe"), bells(F, "robe", "gold", { size: 1.16, wide: 0.072 }), fists(J, 1.14));
  const rows = [[1.03, 0.17, 0.13, -0.004], [0.92, 0.2, 0.155, -0.01, 0.035], [0.6, 0.235, 0.188, -0.012, 0.055], [0.3, 0.285, 0.232, -0.015, 0.068], [0.085, 0.32, 0.262, -0.018, 0.075]], move = robeBones(F);
  put(hose(F, "deep"), gown(F, rows, "robe", { hem: "gold" }));
  for (const [y, a, s] of [[0.72, 0.5, 0.042], [0.46, -0.45, 0.055], [0.62, -1.2, 0.035], [0.3, 0.9, 0.042], [0.55, 2.55, 0.05], [0.32, -2.5, 0.042], [0.75, -2.9, 0.032], [0.27, -0.05, 0.03]]) put(star(rows, y, a, s, "gold", move));
  put(mantle("deep", { y: 1.515, wide: 0.295, deep: 0.185, drop: 0.17, edge: "gold" }));
  put(belt(Y, T, "leather", "gold", { y: 0.975, off: 0.034 }), cord(F, [-0.07, 0.215], "gold", { low: 0.62 }));
  put(pouch([-0.19, 0.89, 0.115], "leather", "deep", "gold", { angle: -0.9, size: 1.15 }), flask([0.19, 0.87, 0.14], { glass: "crystal", cork: "leather", band: "gold", size: 1.25 }), book([0.235, 0.86, -0.035], { cover: "deep", page: "white", clasp: "gold", bone: "hips", x: [0, 0, 1], y: [0, 1, 0] }));
  put(boots(F, { colour: "leather", sole: "dark", top: 1.66, point: 0.05, size: 1.12 }));
  put(staff(grip(F, hold, "r", 1.14), { wood: "leather", crystal: "crystal", band: "gold" }));
  return { name: "Wizard", frame: F, pieces: out, hold, palette: colours({ tone: "peach", hair: [224, 222, 222], robe: [62, 74, 148], deep: [42, 46, 96], gold: [226, 178, 70], leather: [126, 82, 52], crystal: [96, 214, 222], white: [224, 222, 222] }) };
}
export function monk() {
  const F = STURDY, { joints: J, spine: Y, head: H } = F, out = [], put = (...l) => out.push(...l.flat()), T = trunkOf(1.12, 1.16, 0.3), hold = holdBoth(armHold("l", { bend: 66, swing: 2, out: 5, twist: -26 }));
  put(manHead(H, { frown: -0.2, brow: 0.9, wide: 1.09 }), neck(1.15), ring(H), beard(H, { style: "short" }), hood(H, { colour: "brown", edge: "shade", lining: "shade", wide: 1.05 }));
  put(shirt(Y, T, "brown"), bells(F, "brown", "shade", { size: 1.2, wide: 0.07 }), fist(J, 1.14, "skin").map((p) => pair(p)[0]), hand(J, 1.12, "skin", true).map((p) => pair(p)[1]));
  const rows = [[1.03, 0.19, 0.155, 0.006], [0.92, 0.215, 0.172, 0.0, 0.03], [0.6, 0.235, 0.19, -0.008, 0.05], [0.3, 0.26, 0.21, -0.01, 0.06], [0.1, 0.275, 0.226, -0.012, 0.065]];
  put(hose(F, "shade"), gown(F, rows, "brown", { hem: "shade" }));
  put(mantle("shade", { y: 1.52, wide: 0.305, deep: 0.195, drop: 0.19 }));
  // A rope round the belly, knotted, with two ends.
  put(belt(Y, T, "rope", null, { y: 0.985, high: 0.045, off: 0.038 }));
  put(disc([0.05, 1.008, 0.205], [0.15, 0, 1], [[0.03, -0.012], [0.034, 0.014], [0.016, 0.028]], "rope", "hips", { n: 6 }), cord(F, [0.04, 0.215], "rope", { low: 0.6 }), cord(F, [0.085, 0.205], "rope", { low: 0.68 }));
  // Wooden beads from the belt with a round token.
  for (let i = 0; i < 9; i += 1) { const a = (i / 9) * Math.PI * 2; put(ball([-0.11 + Math.sin(a) * 0.045, 0.9 + Math.cos(a) * 0.08, 0.196], 0.016, "wood", "hips", 5)); }
  put(disc([-0.11, 0.79, 0.2], [0, 0, 1], [[0.032, -0.008], [0.034, 0.008], [0.014, 0.016]], (r) => (r ? "rope" : "wood"), "hips", { n: 8 }));
  put(boots(F, { colour: "wood", sole: "dark", top: 1.72, size: 1.14 }));
  // A great book carried against the chest.
  const g = grip(F, hold, "l", 1.14);
  put(held(g, book(add(g.at, [-0.045, 0.095, -0.012]), { cover: "red", page: "page", clasp: "gold", bone: "hand_l", x: [0.97, 0, -0.24], y: [0, 0.97, -0.22] })));
  return { name: "Monk", frame: F, pieces: out, hold, palette: colours({ tone: "peach", hair: [150, 96, 56], brown: [132, 92, 62], shade: [94, 64, 46], rope: [214, 190, 140], wood: [126, 78, 44], red: [146, 48, 42], page: [236, 230, 218], gold: [214, 166, 70] }) };
}
