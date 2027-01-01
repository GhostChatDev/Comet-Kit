// The builder, the farmer and the mechanic.
import { block, strip, onTrunk } from "./wear.js";
import { begin, finish, face, shell, patch, arms, hands, holdArm, hanging } from "./modern-base.js";
import { trousers, legs, shoes, belly, belt, tube } from "./modern-wear.js";
import { collar, front, buttons, pocket, pouch } from "./modern-tops.js";
import { shortHair, beard, ponytail } from "./modern-hair.js";
import { hardHat, strawHat, ballCap } from "./modern-hats.js";
import { hammer, fork, wrench, toolbox } from "./modern-tools.js";

export function builder() {
  const p = begin({ name: "Builder", tone: [[214, 150, 108], [172, 112, 78]], hair: [168, 108, 56], wide: 1.15, tall: 1.015,
    colours: { orange: [236, 108, 36], yellow: [246, 196, 44], silver: [190, 198, 208], blue: [74, 112, 152], denim: [62, 78, 108], leather: [138, 90, 52] } });
  holdArm(p, "r", { out: 10, bend: 22 });
  face(p, { brow: 1.35, frown: 0.6 }); shortHair(p, "hat"); beard(p, "short");
  shell(p, { off: 0.008, colour: "blue" }); collar(p, "blue", { off: 0.02 });
  patch(p, [[1.51, -0.9, 0.9], [1.43, -0.06, 0.06]], "skin", { off: 0.016, thick: 0.004 });
  buttons(p, [1.38, 1.3, 1.22, 1.14], "dark", { off: 0.02, r: 0.007 });
  // The bright vest: flat rings, so that its two silver bands lie true on it.
  const vest = [[1.53, 1.9], [1.47, 1.8], [1.39, 1.4], [1.31, 1.15], [1.21, 1.1], [1.17, 1.1], [1.1, 1.1], [1.06, 1.1], [1.0, 1.1]];
  front(p, vest, "orange", { off: 0.03, lapel: "yellow", wide: vest.map(() => 0.16) });
  for (const band of [vest.slice(4, 6), vest.slice(6, 8)]) front(p, band, "silver", { off: 0.036 });
  pocket(p, 2.3, 1.33, "orange", { flap: "yellow", off: 0.042, wide: 0.55, high: 0.06 });
  buttons(p, [1.335], "dark", { u: 2.1, off: 0.06, r: 0.006 });
  // The tool belt.
  belt(p, "leather", "silver", { y: 0.985, off: 0.036 });
  pouch(p, 2.2, 0.91, [0.06, 0.075, 0.032], "leather", { flap: "dark" }); pouch(p, -2.0, 0.92, [0.052, 0.065, 0.03], "leather", { flap: "dark" }); pouch(p, -4.0, 0.92, [0.055, 0.07, 0.03], "leather");
  pouch(p, 4.6, 0.95, [0.038, 0.04, 0.03], "yellow", { flap: "dark" });
  for (const [u, d] of [[2.0, 0.03], [2.45, 0.05]]) { const at = onTrunk(u, 0.99, 0.07, p.table); p.put(tube([at, [at[0], at[1] + d, at[2] + 0.006]], [0.008, 0.011], u > 2.2 ? "silver" : "orange", "hips", { n: 5 })); }
  arms(p, [[-0.34, -0.012, "blue"], [0.08, 0.008, "blue"], [0.6, 0.01, "blue"], [0.92, 0.012, "blue"], [0.93, 0.026, "blue"], [1.13, 0.024, "blue"], [1.14, 0.002, "skin"], [1.3, 0.001, "skin"], [1.6, 0, "skin"], [1.97, 0, "skin"]]);
  hands(p, { left: "open", right: "fist", size: 1.22 });
  trousers(p, "denim", { fit: 0.016, waist: 1.0, tuck: 1.67 });
  for (const s of ["l", "r"]) { const x = (s === "l" ? 1 : -1) * 0.104; p.put(block([x, 0.49, 0.082], [0.058, 0.07, 0.022], "dark", `shin_${s}`, { cut: 0.3 }), block([x, 0.49, 0.104], [0.036, 0.044, 0.008], "silver", `shin_${s}`, { cut: 0.4 })); }
  legs(p, [[1.66, 0.014, "leather"], [1.7, 0.034, "leather"], [1.98, 0.026, "leather"]]);
  shoes(p, { upper: "leather", sole: "dark", toe: "leather", lace: "yellow", high: 0.14, thick: 0.042, broad: 1.18 });
  hardHat(p, "yellow", "silver"); hammer(p, "r", { haft: "leather", head: "silver" });
  return finish(p);
}

export function farmer() {
  const p = begin({ name: "Farmer", tone: [[230, 164, 128], [188, 112, 86]], hair: [188, 182, 176], wide: 1.1, tall: 0.985,
    colours: { red: [172, 60, 46], denim: [72, 104, 146], straw: [222, 182, 100], wood: [126, 80, 46], green: [80, 104, 64], steel: [152, 160, 170] } });
  holdArm(p, "r", { out: 12, bend: 66, forward: -2 });
  face(p, { brow: 1.5, frown: 0.2 }); shortHair(p, "hat"); beard(p, "full");
  shell(p, { off: 0.008, colour: "red" }); collar(p, "red", { off: 0.02 }); buttons(p, [1.44, 1.38], "white", { off: 0.022, r: 0.006 });
  // Bib and braces over the shirt.
  belly(p, [[1.12, 0.018], [1.0, 0.026], [0.93, 0.028], [0.86, 0.016]], "denim");
  patch(p, [[1.33, -1.35, 1.35], [1.22, -1.5, 1.5], [1.1, -1.9, 1.9]], "denim", { off: 0.026, thick: 0.01, steps: 4 });
  pocket(p, 0, 1.27, "denim", { off: 0.04, wide: 0.85, high: 0.085 }); buttons(p, [1.265], "straw", { off: 0.058, r: 0.006 });
  for (const s of [1, -1]) {
    p.put(tube([[s * 0.082, 1.31, 0.18], [s * 0.104, 1.42, 0.165], [s * 0.112, 1.505, 0.084], [s * 0.11, 1.522, -0.04], [s * 0.085, 1.48, -0.135], [-s * 0.01, 1.33, -0.15], [-s * 0.07, 1.14, -0.13]], 0.021, "denim", "chest", { n: 4, flat: 0.45, face: [1, 0, 0] }), block([s * 0.084, 1.318, 0.196], [0.02, 0.022, 0.01], "straw", "chest", { cut: 0.35 }));
    pocket(p, s * 2.0, 0.99, "denim", { off: 0.04, wide: 0.7, high: 0.08 });
  }
  arms(p, [[-0.34, -0.01, "red"], [0.08, 0.012, "red"], [0.6, 0.012, "red"], [0.94, 0.012, "red"], [0.95, 0.026, "red"], [1.15, 0.024, "red"], [1.16, 0.002, "skin"], [1.5, 0, "skin"], [1.97, 0, "skin"]]);
  hands(p, { left: "open", right: "fist" });
  trousers(p, "denim", { fit: 0.022, waist: 1.0, tuck: 1.43 });
  p.put(block([0.104, 0.56, 0.098], [0.04, 0.042, 0.008], "red", "thigh_l", { cut: 0.15 }));
  legs(p, [[1.42, 0.028, "green"], [1.43, 0.046, "straw"], [1.48, 0.044, "green"], [1.75, 0.028, "green"], [2.0, 0.024, "green"]]);
  shoes(p, { upper: "green", sole: "dark", toe: "green", high: 0.135, thick: 0.038, broad: 1.18 });
  strawHat(p, "straw", "red"); fork(p, "r");
  return finish(p);
}

export function mechanic() {
  const p = begin({ name: "Mechanic", woman: true, tone: [[210, 146, 104], [166, 106, 74]], hair: [52, 32, 34], lip: [172, 82, 72], wide: 1.1, tall: 1.0,
    colours: { slate: [76, 102, 128], red: [196, 62, 46], silver: [178, 188, 200], leather: [130, 86, 52], navy: [50, 66, 90] } });
  holdArm(p, "r", { out: 14, bend: 30 }); holdArm(p, "l", { out: 9, bend: 6 });
  face(p, { look: 0.3 }); ponytail(p, { tie: "red", end: -0.05, hat: true }); ballCap(p, "red", { bill: "navy", backwards: true });
  // Coveralls, zipped, open at the neck over a white shirt.
  const rows = [[1.53, 1.6], [1.47, 1.2], [1.34, 0.04], [1.19, 0], [1.1, 0], [1.0, 0]];
  front(p, rows.slice(0, 3).map(([y]) => [y, 0]), "white", { off: 0.006 });
  front(p, rows, "slate", { off: 0.018, lapel: "navy", wide: [0.5, 0.85, 0.1] });
  patch(p, [[1.34, -0.1, 0.1], [1.2, -0.12, 0.12], [1.02, -0.12, 0.12]], "silver", { off: 0.022, thick: 0.006, steps: 1 });
  pocket(p, 2.0, 1.33, "slate", { flap: "navy", off: 0.022, wide: 0.6, high: 0.065 });
  patch(p, [[1.3, -2.7, -1.2], [1.245, -2.7, -1.2]], "white", { off: 0.026, thick: 0.006 }); patch(p, [[1.282, -2.4, -1.5], [1.262, -2.4, -1.5]], "red", { off: 0.031, thick: 0.004 });
  belt(p, "leather", "silver", { y: 1.01, off: 0.022 });
  for (const s of [1, -1]) pocket(p, s * 1.9, 0.95, "slate", { flap: "navy", off: 0.022, wide: 0.7, high: 0.07 });
  p.put(strip([[-0.11, 0.9, -0.1, 0.028], [-0.14, 0.8, -0.14, 0.04], [-0.145, 0.68, -0.14, 0.048]], "red", hanging(p), { look: [-0.5, 0, -0.85], thick: 0.014, point: 0.045 }));
  arms(p, [[0.02, 0.014, "slate"], [0.3, 0.018, "slate"], [0.9, 0.016, "slate"], [0.91, 0.03, "navy"], [1.14, 0.026, "navy"], [1.15, 0.002, "skin"], [1.5, 0, "skin"], [1.97, 0, "skin"]]);
  hands(p, { left: "fist", right: "fist", colour: "leather", size: 0.95 });
  trousers(p, "slate", { fit: 0.022, cuff: "navy", end: 1.8 });
  legs(p, [[1.72, 0.012, "leather"], [1.76, 0.026, "leather"], [1.98, 0.022, "leather"]]);
  shoes(p, { upper: "leather", sole: "dark", toe: "leather", lace: "silver", high: 0.135, thick: 0.038, broad: 1.15 });
  wrench(p, "r"); toolbox(p, "l");
  return finish(p);
}
