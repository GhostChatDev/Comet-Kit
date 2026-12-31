// The blacksmith and the peasant farmer.
import { strip, wraps, disc, band, block } from "./wear.js";
import { BROAD, STURDY, colours, manHead, neck, fists, trunkOf, grip, armHold, holdBoth, loft, rod, under } from "./medieval-kit.js";
import { shirt, belt, boots, skirt, pouch, hung } from "./medieval-wear.js";
import { beard, short } from "./medieval-hair.js";
import { straw } from "./medieval-hats.js";
import { hammer, fork } from "./medieval-arms.js";
import { tongs } from "./medieval-goods.js";

export function smith() {
  const F = BROAD, { joints: J, spine: Y, head: H } = F, out = [], put = (...l) => out.push(...l.flat()), T = trunkOf(1.2, 1.3, 0.16), hang = hung(Y, J);
  put(manHead(H, { frown: 1.0, brow: 1.5, wide: 1.1 }), neck(1.22), beard(H, { long: 0.42 }));
  // Bare arms, thick, under short sleeves.
  put(wraps(J, "arm", [[0.0, 0.006], [0.4, 0.014], [0.66, 0.006], [0.9, 0.0], [1.04, 0.0], [1.3, 0.01], [1.96, 0.0]], "skin", { size: 1.4 }), wraps(J, "arm", [[-0.3, 0.0], [0.0, 0.022], [0.34, 0.028], [0.36, 0.04], [0.48, 0.04], [0.49, 0.0]], (r) => (r >= 2 ? "shade" : "shirt"), { size: 1.4, top: true }));
  put(wraps(J, "arm", [[1.5, 0.004], [1.52, 0.02], [1.96, 0.016], [1.97, 0.0]], "leather", { size: 1.4 }), wraps(J, "arm", [[1.6, 0.024], [1.66, 0.024]], "dark", { size: 1.4 }), fists(J, 1.3, "shade"));
  put(shirt(Y, T, "shirt"), wraps(J, "leg", [[-0.05, 0.012], [0.4, 0.008], [1.0, 0.012], [1.45, 0.004], [1.8, 0.0]], "trousers", { size: 1.26 }));
  put(skirt(F, { colour: "shirt", low: 0.78, wide: 0.225, deep: 0.165, flare: 0.04, z: -0.01 }));
  put(boots(F, { colour: "leather", sole: "dark", cuff: "shade", top: 1.5, size: 1.28 }));
  // The leather apron: a bib and a long skirt of it, a pocket, straps behind the neck.
  const front = (line, w) => strip(line, "leather", (p) => (p[1] > Y.hips ? [[p[1] > 1.18 ? "chest" : "spine", 1]] : hang(p)), { thick: 0.022 });
  put(front([[0, 1.37, 0.214, 0.105], [0, 1.24, 0.236, 0.125], [0, 1.1, 0.228, 0.155], [0, 0.98, 0.218, 0.185], [0, 0.86, 0.242, 0.205], [0, 0.66, 0.25, 0.2], [0, 0.46, 0.245, 0.185]]));
  put(block([0, 0.77, 0.264], [0.13, 0.078, 0.02], "shade", "hips", { cut: 0.1 }), [-0.07, 0, 0.07].map((x, i) => rod([[[x, 0.82, 0.268], 0.011], [[x * 1.2, 0.9 + (i % 2) * 0.025, 0.272], 0.012]], "hips", "iron")));
  for (const s of [1, -1]) put(rod([[[s * 0.095, 1.36, 0.225], 0.017], [[s * 0.115, 1.45, 0.165], 0.017], [[s * 0.11, 1.53, 0.07], 0.017], [[s * 0.075, 1.54, -0.07], 0.017], [[0, 1.5, -0.13], 0.017]], "chest", "shade", { flat: 0.45 }));
  put(belt(Y, T, "shade", "iron", { y: 0.955, off: 0.05, size: 1.3 }));
  for (const s of [1, -1]) put(disc([s * 0.092, 1.36, 0.246], [0, 0, 1], [[0.022, -0.014], [0.024, 0.006], [0.01, 0.014]], "iron", "chest", { n: 6 }));
  put(tongs([-0.245, 0.93, 0.13], "iron"), pouch([0.255, 0.89, 0.1], "shade", "leather", "iron", { angle: 1.0, size: 1.3 }));
  put(hammer(grip(F, {}, "r", 1.3), { wood: "wood", metal: "iron", band: "steel" }));
  return { name: "Blacksmith", frame: F, pieces: out, palette: colours({ tone: "brown", hair: [44, 34, 34], shirt: [124, 132, 140], trousers: [78, 66, 70], leather: [158, 100, 58], shade: [108, 68, 46], iron: [86, 90, 102], steel: [170, 176, 188], wood: [186, 134, 82] }) };
}
export function farmer() {
  const F = STURDY, { joints: J, spine: Y, head: H } = F, out = [], put = (...l) => out.push(...l.flat()), T = trunkOf(1.06, 1.1), hang = hung(Y, J), hold = holdBoth(armHold("r", { bend: 76, out: 12 }));
  put(manHead(H, { frown: 0.1, brow: 1.0 }), neck(1.0), under(H, short(H), 0.9), beard(H, { style: "short" }), straw(H, { colour: "straw", band: "patch" }));
  put(shirt(Y, T, "tunic"), wraps(J, "arm", [[-0.25, 0.0], [0.1, 0.02], [0.7, 0.014], [0.9, 0.018], [0.92, 0.034], [1.12, 0.034], [1.13, 0.0]], (r) => (r >= 3 ? "linen" : "tunic"), { size: 1.16, top: true }), wraps(J, "arm", [[1.05, 0.0], [1.3, 0.004], [1.96, -0.002]], "skin", { size: 1.18 }), fists(J, 1.16));
  // Trousers rolled up over the shins.
  put(wraps(J, "leg", [[-0.05, 0.012], [0.4, 0.016], [1.0, 0.018], [1.34, 0.016], [1.36, 0.032], [1.52, 0.034], [1.53, 0.004]], (r) => (r >= 3 ? "linen" : "trousers"), { size: 1.16 }), wraps(J, "leg", [[1.45, 0.0], [1.7, 0.002], [1.96, 0.002]], "skin", { size: 1.14 }));
  put(boots(F, { colour: "leather", sole: "dark", top: 1.78, size: 1.18 }));
  put(skirt(F, { colour: "tunic", hem: "linen", low: 0.66, wide: 0.19, deep: 0.14, flare: 0.075 }));
  // Patches, a rope belt, a kerchief at the neck.
  put(block([0.115, 0.775, 0.196], [0.044, 0.042, 0.008], "patch", "thigh_l", { x: [0.95, 0.1, -0.3], z: [0.3, 0.12, 0.945], y: [-0.13, 0.99, -0.08] }), block([-0.075, 1.3, 0.18], [0.038, 0.034, 0.008], "patch", "chest", {}), block([0.095, 0.52, 0.098], [0.04, 0.046, 0.008], "patch", "thigh_l", { cut: 0.1 }));
  put(belt(Y, T, "linen", null, { y: 0.965, high: 0.05, off: 0.026 }), strip([[0.06, 0.98, 0.15, 0.018], [0.075, 0.87, 0.185, 0.02], [0.082, 0.74, 0.2, 0.022]], "linen", hang, { point: 0.04 }), strip([[0.03, 0.975, 0.152, 0.018], [0.02, 0.88, 0.188, 0.022], [0.018, 0.8, 0.2, 0.022]], "linen", hang, { point: 0.04 }));
  put(loft([[1.45, 0.128, 0.11, -0.008], [1.5, 0.1, 0.095, -0.004], [1.515, 0.082, 0.084, 0.002]], "chest", { colour: "patch", n: 10, top: false, bottom: false }), strip([[0, 1.48, 0.096, 0.06], [0, 1.41, 0.142, 0.036], [0, 1.36, 0.158, 0.004]], "patch", "chest", { thick: 0.016 }));
  put(pouch([-0.215, 0.89, 0.075], "leather", "trousers", "linen", { angle: -1.1, size: 1.25 }));
  put(fork(grip(F, hold, "r", 1.16), { wood: "wood", metal: "iron" }));
  return { name: "Farmer", frame: F, pieces: out, hold, palette: colours({ tone: "tan", hair: [56, 40, 34], tunic: [120, 134, 80], linen: [236, 230, 218], patch: [176, 88, 60], trousers: [110, 84, 66], leather: [96, 64, 46], straw: [222, 184, 100], wood: [160, 110, 66], iron: [120, 126, 138] }) };
}
