// People of the road: the merchant, the hunter and the bard.
import { strip, wraps, disc, strap, band } from "./wear.js";
import { pair } from "./kit.js";
import { fist, hand } from "./hero-body.js";
import { WOMAN, wrap } from "./heroine-body.js";
import { STURDY, colours, manHead, neck, trunkOf, grip, armHold, holdBoth, add, rod, under, loft, quat } from "./medieval-kit.js";
import { gown, hose, shirt, belt, boots, skirt, cape, pouch, mantle, robeBones, hung } from "./medieval-wear.js";
import { womanCap, fringe, curls, beard, short } from "./medieval-hair.js";
import { wrapHead, feathered } from "./medieval-hats.js";
import { longbow, quiver, dagger } from "./medieval-arms.js";
import { satchel, lute } from "./medieval-goods.js";
import { womanBase, sleeve, shoes, face } from "./medieval-woman.js";

export function merchant() {
  const F = WOMAN, { joints: J, spine: Y, head: H } = F, out = [], put = (...l) => out.push(...l.flat()), move = robeBones(F), hold = holdBoth(armHold("l", { bend: 74, swing: 4, out: 8 }));
  put(womanBase(F, { shirt: "saffron", sleeve: 6, left: "fist" }), face(H, { wide: 1.02, chin: 1.03, look: 0.1, eye: { open: 0.06, tilt: 0.16 } }), under(H, womanCap(H), 0.86), under(H, fringe(H, { down: -0.05, width: 0.7 }), 0.84), wrapHead(H, { colour: "teal", stripe: "saffron", jewel: "gold" }));
  for (const s of [1, -1]) put(disc([H.at[0] + s * H.high * 0.34, H.at[1] + H.high * 0.24, H.at[2] - 0.008], [s, 0, 0.2], [[0.008, -0.006], [0.02, 0], [0.008, 0.008]], "gold", "head", { n: 6 }));
  // A long coat, open in front over a saffron gown.
  const rows = [[1.03, 0.115, 0.09, -0.004], [0.9, 0.175, 0.135, -0.012, 0.03], [0.6, 0.215, 0.17, -0.012, 0.05], [0.3, 0.245, 0.195, -0.012, 0.06], [0.11, 0.26, 0.21, -0.012, 0.065]];
  put(hose(F, "plum"), gown(F, rows, "saffron", { hem: "plum" }));
  put(wrap([[1.405, 0.01], [1.36, 0.02], [1.25, 0.022], [1.17, 0.016], [1.08, 0.018], [1.0, 0.022]], F, (r, c) => (c === 0 || c === 13 ? null : "teal")));
  const coat = [[1.03, 0.138, 0.112, -0.008], [0.9, 0.208, 0.162, -0.02, 0.02], [0.6, 0.262, 0.205, -0.03, 0.035], [0.34, 0.292, 0.23, -0.038, 0.045]];
  const shell = gown(F, coat, "teal", { n: 20, hem: "gold" }), open = shell.faces.filter((f) => !f.v.some((v) => { const [x, , z] = shell.points[v]; return z > 0.02 && Math.abs(x) < 0.06; }));
  put({ ...shell, faces: open });
  put(belt(Y, trunkOf(0.74, 0.78), "plum", "gold", { y: 0.99, high: 0.06, off: 0.026, size: 0.8 }));
  put(sleeve(F, [[0.02, 0.01], [0.2, 0.024], [0.9, 0.018], [1.4, 0.03], [1.72, 0.042], [1.73, 0.03], [1.5, 0.01]], "teal"), sleeve(F, [[1.66, 0.046], [1.76, 0.05], [1.762, 0.038], [1.67, 0.034]], "gold"));
  put(shoes(F, "leather", "dark"));
  // The satchel with its rolls on her right hip, its strap across the chest; a coin purse in front.
  put(satchel([-0.27, 0.86, 0.02], { leather: "leather", flap: "plum", stud: "gold", roll: "white", angle: -1.45, size: 1.05 }));
  put(strip([[0.125, 1.385, 0.01], [0.092, 1.36, 0.085], [0.04, 1.27, 0.17], [-0.04, 1.17, 0.135], [-0.11, 1.07, 0.11], [-0.19, 0.98, 0.09], [-0.262, 0.92, 0.04]].map((p) => [...p, 0.018]), "leather", (p) => (p[1] > 1.14 ? [["chest", 1]] : p[1] > 1.0 ? [["spine", 1]] : [["hips", 1]]), { look: [0.1, 0.4, 0.9], thick: 0.014 }));
  put(loft([[0.86, 0.022, 0.02], [0.89, 0.05, 0.045], [0.94, 0.046, 0.04], [0.97, 0.018, 0.016], [0.995, 0.03, 0.028]], "hips", { at: [0.11, -0.01, 0.175], colour: (r) => (r === 3 ? "gold" : "plum"), n: 8 }));
  // A balance to weigh with, held in the left hand.
  const g = grip(F, hold, "l", 0.84), P = (x, y, z) => add(g.at, [x, y, z + 0.015]), scale = [rod([[P(0, -0.02, 0), 0.011], [P(0, 0.07, 0), 0.011]], g.bone, "gold"), rod([[P(-0.11, 0.07, 0), 0.008], [P(0.11, 0.07, 0), 0.008]], g.bone, "gold"),
    ...[-0.1, 0.1].flatMap((x) => [rod([[P(x, 0.07, 0), 0.003], [P(x, -0.08, 0), 0.003]], g.bone, "gold", { n: 3 }), loft([[-0.105, 0.02, 0.02], [-0.082, 0.05, 0.05], [-0.074, 0.052, 0.052]], g.bone, { at: P(x, 0, 0), colour: "gold", n: 8 })])];
  put(scale.map((p) => ({ ...p, points: p.points.map(g.back) })));
  return { name: "Merchant", frame: F, pieces: out, hold, palette: colours({ tone: "brown", hair: [36, 28, 32], lip: [146, 66, 62], teal: [34, 112, 112], saffron: [222, 152, 52], plum: [118, 48, 78], gold: [234, 190, 80], leather: [122, 78, 50], white: [236, 230, 218] }) };
}
export function hunter() {
  const F = STURDY, { joints: J, spine: Y, head: H } = F, out = [], put = (...l) => out.push(...l.flat()), T = trunkOf(1.08, 1.12), hang = hung(Y, J), hold = holdBoth(armHold("l", { bend: 76, out: 19 }));
  put(manHead(H, { frown: 0.9, brow: 1.1, wide: 0.97 }), neck(1.0), short(H), beard(H, { long: 0.18 }));
  put(shirt(Y, T, "moss"), wraps(J, "arm", [[-0.25, 0.0], [0.1, 0.016], [0.7, 0.012], [1.1, 0.012], [1.4, 0.004]], "moss", { size: 1.15, top: true }), wraps(J, "arm", [[1.3, 0.01], [1.32, 0.026], [1.97, 0.018], [1.98, 0.002]], "leather", { size: 1.16 }), wraps(J, "arm", [[1.5, 0.03], [1.58, 0.03]], "dark", { size: 1.16 }), wraps(J, "arm", [[1.74, 0.027], [1.82, 0.027]], "dark", { size: 1.16 }));
  put(fist(J, 1.14, "leather").map((p) => pair(p)[0]), hand(J, 1.14, "leather", true).map((p) => pair(p)[1]));
  put(wraps(J, "leg", [[-0.05, 0.012], [0.4, 0.01], [1.0, 0.012], [1.5, 0.004], [1.8, 0.0]], "hose", { size: 1.14 }), boots(F, { colour: "leather", sole: "dark", cuff: "fur", top: 1.2, size: 1.18 }));
  put(skirt(F, { colour: "moss", hem: "leather", low: 0.7, wide: 0.19, deep: 0.138, flare: 0.07, fold: 0.07 }));
  // A leather jerkin, a cape of fur on the shoulders, two belts.
  put(band([[1.44, 0.016], [1.36, 0.026], [1.26, 0.028], [1.16, 0.026], [1.02, 0.024], [0.99, 0.024]], Y, "leather", { table: T }));
  for (const y of [1.31, 1.23, 1.15]) put(rod([[[-0.03, y, 0.215 - (1.31 - y) * 0.3], 0.008], [[0.03, y - 0.03, 0.215 - (1.34 - y) * 0.3], 0.008]], "chest", "cord", { n: 4 }), rod([[[0.03, y, 0.215 - (1.31 - y) * 0.3], 0.008], [[-0.03, y - 0.03, 0.215 - (1.34 - y) * 0.3], 0.008]], "chest", "cord", { n: 4 }));
  put(mantle("fur", { y: 1.53, wide: 0.3, deep: 0.195, drop: 0.17 }));
  put(belt(Y, T, "dark", "cord", { y: 0.97, off: 0.042 }), pouch([0.19, 0.89, 0.13], "leather", "hose", "cord", { angle: 0.85, size: 1.15 }));
  put(dagger({ at: [-0.215, 0.94, 0.11], back: (p) => p, bone: "hips" }, { way: [-0.12, -0.98, 0.12], flat: [0.6, 0, 0.8], blade: "leather", metal: "cord", hilt: "dark" }));
  put(strap([[2.7, 1.46], [1.6, 1.36], [0, 1.24], [-1.8, 1.12], [-3.2, 1.02]], Y, "dark", { table: T, off: 0.032, wide: 0.022 }));
  put(quiver({ from: [0.08, 1.0, -0.215], to: [-0.16, 1.5, -0.225], body: "leather", band: "dark", shaft: "cord", feather: "red" }));
  put(longbow(grip(F, hold, "l", 1.14), { wood: "wood", grip: "dark", cord: "cord", tip: "cord" }));
  return { name: "Hunter", frame: F, pieces: out, hold, palette: colours({ tone: "peach", hair: [172, 112, 56], moss: [72, 98, 62], leather: [126, 80, 52], hose: [96, 84, 70], fur: [176, 158, 132], cord: [224, 204, 160], red: [178, 62, 46], wood: [162, 108, 62] }) };
}
export function bard() {
  const F = WOMAN, { joints: J, spine: Y, head: H } = F, out = [], put = (...l) => out.push(...l.flat()), hang = hung(Y, J);
  const q = (side, x, y, z) => ({ [`upperarm_${side}`]: quat(...x), [`forearm_${side}`]: quat(...y), [`hand_${side}`]: quat(...z) });
  // Both arms hold the lute: the left out to its neck, the right across to the strings (the turns were solved for those two places).
  const hold = holdBoth(q("l", [3, 1, -26], [-118, 50, -26], [0, 0, 0]), q("r", [-2, 26, 35], [-85, -26, 28], [0, 0, 0]));
  put(womanBase(F, { shirt: "coral", sleeve: 6, left: "fist" }), face(H, { wide: 1.04, chin: 0.94, look: -0.1, eye: { open: 0.066, tilt: 0.04 } }), under(H, curls(H, { rows: undefined, size: 1.35 }), 0.9), feathered(H, { colour: "indigo", brim: "coral", feather: "gold", side: -1 }));
  for (const side of [1, -1]) put(disc([H.at[0] + side * H.high * 0.33, H.at[1] + H.high * 0.27, H.at[2] - 0.008], [side, 0, 0.2], [[0.008, -0.006], [0.018, 0], [0.008, 0.008]], "gold", "head", { n: 6 }));
  // A doublet in two colours with a short peplum, puffed sleeves, hose of two colours.
  put(wrap([[1.41, 0.01], [1.36, 0.02], [1.25, 0.022], [1.17, 0.018], [1.08, 0.018], [1.02, 0.02]], F, (r, c) => (c < 7 ? "indigo" : "coral")));
  put(gown(F, [[1.04, 0.124, 0.1, -0.005], [0.94, 0.176, 0.138, -0.014, 0.03], [0.84, 0.205, 0.158, -0.016, 0.09]], "indigo", { hem: "gold", bones: hang }));
  put(gown(F, [[1.055, 0.128, 0.106, -0.004], [1.005, 0.146, 0.12, -0.006], [1.004, 0.134, 0.108, -0.006]], "gold", { bones: robeBones(F) }));
  put(sleeve(F, [[0.02, 0.008], [0.2, 0.04], [0.6, 0.048], [0.8, 0.01]], "indigo"), sleeve(F, [[0.76, 0.012], [0.86, 0.014]], "gold"), sleeve(F, [[1.5, 0.004], [1.52, 0.016], [1.94, 0.014], [1.95, 0.002]], "gold"));
  for (const y of [1.33, 1.27, 1.21]) put(disc([0, y, y > 1.3 ? 0.115 : y > 1.25 ? 0.14 : 0.12], [0, 0, 1], [[0.014, -0.008], [0.016, 0.006], [0.006, 0.012]], "gold", "chest", { n: 6 }));
  for (const [side, colour] of [["l", "indigo"], ["r", "coral"]]) put(wraps(J, "leg", [[0.0, -0.012], [0.5, -0.01], [1.0, -0.006], [1.5, -0.01]], colour).filter((_, i) => i === (side === "l" ? 0 : 1)));
  put(boots(F, { colour: "leather", sole: "dark", cuff: "gold", top: 1.36, size: 0.9, turn: 0.14, point: 0.04 }));
  put(cape(F, { colour: "coral", lining: "gold", edge: "gold", hem: 0.66, wide: 0.165, spread: 0.11, top: 1.39, back: -0.115, out: -0.15, zig: 0.06 }));
  put(lute([-0.035, 1.075, 0.205], [0.94, 0.34, 0.03], { wood: "leather", face: "wood", dark: "dark", cord: "white", bone: "chest" }));
  put(pouch([-0.17, 0.93, 0.05], "leather", "coral", "gold", { angle: -1.3, size: 0.85 }));
  // She plays on through a strike too: the lute stays in her hands.
  return { name: "Bard", frame: F, pieces: out, hold: { ...hold, strike: hold.idle }, palette: colours({ tone: "tan", hair: [86, 44, 34], lip: [180, 78, 72], coral: [204, 92, 66], indigo: [66, 62, 122], gold: [232, 184, 76], leather: [128, 78, 46], wood: [216, 164, 98], white: [236, 230, 218] }) };
}
