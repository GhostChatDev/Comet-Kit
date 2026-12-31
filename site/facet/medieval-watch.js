// The town guard and the rogue.
import { strip, wraps, disc, strap, block } from "./wear.js";
import { WOMAN, wrap, TORSO_W } from "./heroine-body.js";
import { colours, armHold, holdBoth, grip, under, loft } from "./medieval-kit.js";
import { gown, robeBones, boots, cape, pouch, hung } from "./medieval-wear.js";
import { womanCap, fringe, braid } from "./medieval-hair.js";
import { kettle, hood } from "./medieval-hats.js";
import { spear, dagger, backShield } from "./medieval-arms.js";
import { womanBase, bodice, sleeve, front, face } from "./medieval-woman.js";

export function guard() {
  const F = WOMAN, { joints: J, spine: Y, head: H } = F, out = [], put = (...l) => out.push(...l.flat()), hang = hung(Y, J), hold = holdBoth(armHold("r", { bend: 80, out: 12 }));
  put(womanBase(F, { shirt: "quilt", sleeve: 6, hands: "leather", left: "fist", right: "fist" }), face(H, { wide: 1.06, chin: 0.96, look: 0.6, eye: { open: 0.058 } }), under(H, womanCap(H), 0.9), under(H, fringe(H, { down: 0.05, width: 0.85 }), 0.86), braid(H, { over: 1, tie: "red" }), kettle(H, { colour: "steel", rim: "iron" }));
  // A quilted coat: ridges up and down, long to the thigh.
  put(wrap([[1.43, 0.012], [1.36, 0.022], [1.25, 0.022], [1.18, 0.02], [1.08, 0.022], [0.99, 0.022]], F, "quilt"));
  put(gown(F, [[1.02, 0.124, 0.1, -0.005], [0.9, 0.19, 0.142, -0.012, 0.035], [0.72, 0.222, 0.165, -0.012, 0.05], [0.62, 0.232, 0.175, -0.012, 0.055]], "quilt", { hem: "leather", bones: hang }));
  // The town's red cloth over it, with a white bar and a gold disc.
  const line = (pts, look) => strip(pts, (r) => (r === pts.length - 3 ? "white" : "red"), (p) => (p[1] > Y.hips ? [[p[1] > 1.14 ? "chest" : "spine", 1]] : hang(p)), { look, thick: 0.014 });
  put(line([[0, 1.385, 0.092, 0.07], [0, 1.27, 0.166, 0.082], [0, 1.18, 0.14, 0.078], [0, 1.02, 0.12, 0.08], [0, 0.9, 0.172, 0.092], [0, 0.72, 0.192, 0.1], [0, 0.66, 0.195, 0.102], [0, 0.6, 0.198, 0.104], [0, 0.56, 0.2, 0.104]], [0, 0, 1]));
  put(line([[0, 1.4, -0.11, 0.08], [0, 1.25, -0.142, 0.085], [0, 1.02, -0.11, 0.08], [0, 0.9, -0.17, 0.095], [0, 0.72, -0.2, 0.102], [0, 0.66, -0.202, 0.104], [0, 0.6, -0.204, 0.105], [0, 0.56, -0.205, 0.105]], [0, 0, -1]));
  put(disc([0, 1.272, 0.18], [0, 0.15, 1], [[0.038, -0.012], [0.04, 0.008], [0.018, 0.018]], (r) => (r ? "white" : "gold"), "chest", { n: 8 }));
  put(gown(F, [[1.055, 0.128, 0.122, 0.0], [1.0, 0.146, 0.13, -0.002], [0.999, 0.134, 0.114, -0.002]], "leather", { bones: robeBones(F) }), block([0, 1.027, 0.134], [0.028, 0.028, 0.009], "gold", "hips", { cut: 0.2 }));
  // Padded shoulders, bracers, hose and tall boots.
  put(sleeve(F, [[0.02, 0.01], [0.18, 0.034], [0.44, 0.03], [0.5, 0.008]], "leather"), sleeve(F, [[1.3, 0.004], [1.32, 0.016], [1.9, 0.014], [1.92, 0.002]], "leather"));
  put(wraps(J, "leg", [[0.0, -0.012], [0.5, -0.01], [1.0, -0.004], [1.3, -0.008]], "hose"), boots(F, { colour: "leather", sole: "dark", cuff: "hose", top: 1.14, size: 0.9, turn: 0.14 }));
  put(backShield({ face: "red", rim: "iron", boss: "gold", size: 0.26, at: [0, 1.18, -0.172] }));
  put(strap([[-2.6, 1.36], [-1.4, 1.33], [0, 1.2], [1.6, 1.08], [3, 1.03]], Y, "leather", { table: TORSO_W, off: 0.03, wide: 0.018 }));
  put(spear(grip(F, hold, "r", 0.84), { wood: "wood", metal: "steel", tie: "red", high: 2.0 }));
  put(pouch([-0.17, 0.93, 0.07], "leather", "hose", "gold", { angle: -1.1 }));
  return { name: "Town guard", frame: F, pieces: out, hold, palette: colours({ tone: "olive", hair: [52, 36, 32], lip: [178, 92, 82], quilt: [204, 164, 96], leather: [120, 76, 50], steel: [178, 186, 198], iron: [104, 112, 128], red: [164, 48, 46], white: [236, 230, 218], gold: [204, 164, 96], hose: [80, 66, 70], wood: [120, 76, 50] }) };
}
export function rogue() {
  const F = WOMAN, { joints: J, spine: Y, head: H } = F, out = [], put = (...l) => out.push(...l.flat()), hang = hung(Y, J), hold = holdBoth(armHold("l", { bend: 36, out: 14 }), armHold("r", { bend: 42, out: 15 }));
  put(womanBase(F, { shirt: "shadow", sleeve: 6, hands: "leather", left: "fist", right: "fist" }), face(H, { wide: 0.95, chin: 1.04, look: 0.9, eye: { open: 0.052, tilt: 0.18 } }), under(H, womanCap(H), 0.98), under(H, fringe(H, { down: -0.2, side: -1, width: 0.95 }), 0.98), hood(H, { colour: "cloak", edge: "trim", lining: "shadow", wide: 1.02, down: -0.12 }));
  // A scarf pulled down round the neck.
  put(loft([[1.385, 0.092, 0.082, -0.008], [1.425, 0.098, 0.092, -0.004], [1.465, 0.068, 0.07, 0.002]], "chest", { colour: (r) => (r ? "trim" : "cloak"), n: 10, top: false, bottom: false, fold: 0.04 }));
  put(bodice(F, { colour: "leather", trim: "trim", lace: "trim", top: 1.24, off: 0.017 }));
  // A short cloak to the knees, cut ragged.
  put(cape(F, { colour: "cloak", lining: "shadow", edge: "cloak", hem: 0.62, wide: 0.17, spread: 0.14, top: 1.39, back: -0.115, out: -0.17, zig: 0.11 }));
  put(gown(F, [[1.02, 0.122, 0.098, -0.006], [0.92, 0.172, 0.135, -0.014, 0.02], [0.84, 0.186, 0.146, -0.016, 0.07]], "cloak", { bones: hang }));
  // Belts, a strap with little knives, pouches.
  put(gown(F, [[1.055, 0.126, 0.104, -0.004], [1.0, 0.146, 0.118, -0.006], [0.999, 0.134, 0.104, -0.006]], "leather", { bones: robeBones(F) }), block([0, 1.027, 0.122], [0.026, 0.026, 0.009], "steel", "hips", { cut: 0.25 }));
  put(strip([[-0.108, 1.355, 0.055], [-0.07, 1.3, 0], [0.0, 1.21, 0], [0.066, 1.11, 0], [0.098, 1.05, 0]].map(([x, y, z], i) => [...(z ? [x, y, z] : front(x, y, [0, 0.026, 0.034, 0.028, 0.02][i])), 0.017]), "trim", (p) => [[p[1] > 1.14 ? "chest" : "spine", 1]], { look: [0.1, 0.5, 0.8], thick: 0.01 }));
  put(pouch([-0.158, 0.955, 0.07], "leather", "trim", "steel", { angle: -1.2, size: 0.9 }), pouch([0.13, 0.95, 0.11], "leather", "trim", "steel", { angle: 0.8, size: 0.75 }));
  put(sleeve(F, [[0.02, 0.008], [0.16, 0.026], [0.42, 0.02], [0.46, 0.006]], "leather"), sleeve(F, [[1.22, 0.004], [1.24, 0.018], [1.6, 0.012], [1.93, 0.014], [1.95, 0.002]], "leather"), sleeve(F, [[1.4, 0.022], [1.48, 0.022]], "trim"), sleeve(F, [[1.7, 0.019], [1.78, 0.02]], "trim"));
  put(wraps(J, "leg", [[0.0, -0.01], [0.5, -0.008], [1.0, -0.002], [1.34, -0.004]], "shadow"), boots(F, { colour: "leather", sole: "dark", cuff: "trim", top: 1.04, size: 0.9, turn: 0.14, point: 0.012 }));
  for (const s of ["l", "r"]) { const g = grip(F, hold, s, 0.84), x = s === "l" ? 1 : -1; put(dagger(g, { way: [x * 0.25, -0.55, 0.8], flat: [1, 0, 0], blade: "steel", metal: "trim", hilt: "shadow" })); }
  return { name: "Rogue", frame: F, pieces: out, hold, palette: colours({ tone: "peach", hair: [44, 30, 48], lip: [168, 76, 80], iris: [88, 84, 96], cloak: [58, 72, 84], shadow: [88, 84, 96], leather: [112, 72, 56], trim: [150, 52, 60], steel: [188, 196, 208] }) };
}
