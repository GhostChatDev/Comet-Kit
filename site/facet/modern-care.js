// The firefighter, the doctor and the nurse.
import { block, onTrunk } from "./wear.js";
import { begin, finish, face, shell, patch, skirt, arms, hands, holdArm } from "./modern-base.js";
import { front, buttons, pocket } from "./modern-tops.js";
import { scrubCap } from "./modern-hats.js";
import { caseBag } from "./modern-bags.js";
import { trousers, legs, shoes, belly, button, turnedShape, tube } from "./modern-wear.js";
import { shortHair, bun, beard, glasses, cap } from "./modern-hair.js";
import { fireHelmet, airTank, fireAxe, stethoscope, clipboard } from "./modern-things.js";

export function firefighter() {
  const p = begin({ name: "Firefighter", tone: [[176, 112, 78], [138, 82, 58]], hair: [56, 38, 32], wide: 1.1, tall: 1.02,
    colours: { coat: [184, 134, 74], stripe: [240, 204, 60], silver: [186, 192, 200], red: [190, 48, 38], wood: [128, 80, 46] } });
  face(p, { brow: 1.25, frown: 0.9 }); shortHair(p, "hat"); beard(p, "moustache");
  // The turnout coat: thick, closed, long over the hips, with bright bands.
  shell(p, { off: 0.02, colour: "coat" });
  skirt(p, [[1.04, 0.026], [0.94, 0.036], [0.79, 0.044, 0.3], [0.758, 0.05, 0.3], [0.728, 0.05, 0.3], [0.7, 0.048, 0.3], [0.665, 0.044, 0.3]], (r) => ["coat", "coat", "stripe", "silver", "stripe", "coat"][r]);
  belly(p, [[1.29, 0.036], [1.265, 0.046], [1.235, 0.046], [1.21, 0.036]], "stripe", { bottom: false });
  belly(p, [[1.262, 0.047], [1.238, 0.047]], "silver", { bottom: false });
  patch(p, [[1.46, -0.3, 0.3], [1.3, -0.3, 0.3], [1.1, -0.34, 0.34], [0.96, -0.36, 0.36]], "coat", { off: 0.044, thick: 0.012 });
  for (const y of [1.39, 1.17, 1.075]) p.put(block(onTrunk(0, y, 0.064, p.table), [0.034, 0.017, 0.008], "dark", y > 1.2 ? "chest" : "spine", { cut: 0.25 }), block(onTrunk(0, y, 0.073, p.table), [0.011, 0.012, 0.006], "silver", y > 1.2 ? "chest" : "spine", { cut: 0.2 }));
  p.put(turnedShape([0, 1.515, -0.012], [[0.108, -0.012, 0.102], [0.096, 0.052, 0.09], [0.08, 0.066, 0.076], [0.07, 0.02, 0.068]], "coat", "chest", { n: 10, top: false, bottom: false }));
  // Flap pockets on the skirt of the coat.
  for (const s of [1, -1]) { const at = onTrunk(s * 1.9, 0.93, 0.05, p.table); p.put(block([at[0] * 1.02, 0.875, at[2] + 0.012], [0.052, 0.05, 0.016], "coat", s > 0 ? "thigh_l" : "thigh_r", { cut: 0.2 }), block([at[0] * 1.02, 0.925, at[2] + 0.018], [0.058, 0.017, 0.018], "stripe", "hips", { cut: 0.3 })); }
  arms(p, [[-0.34, -0.012, "coat"], [0.08, 0.008, "coat"], [0.6, 0.022, "coat"], [1.0, 0.026, "coat"], [1.45, 0.028, "coat"], [1.58, 0.034, "stripe"], [1.66, 0.036, "silver"], [1.73, 0.036, "stripe"], [1.8, 0.033, "coat"], [1.9, 0.03, "dark"], [1.95, 0.004, "dark"]]);
  hands(p, { left: "open", right: "fist", colour: "dark", size: 1.24 });
  trousers(p, "coat", { fit: 0.022, tuck: 1.57 });
  legs(p, [[1.22, 0.02, "coat"], [1.3, 0.038, "stripe"], [1.4, 0.038, "silver"], [1.45, 0.038, "stripe"], [1.52, 0.03, "coat"], [1.53, 0.018, "coat"]]);
  legs(p, [[1.56, 0.018, "dark"], [1.6, 0.036, "dark"], [1.68, 0.03, "dark"], [1.98, 0.024, "dark"]]);
  shoes(p, { upper: "dark", sole: "dark", toe: "dark", high: 0.14, thick: 0.04, broad: 1.2 });
  fireHelmet(p); airTank(p); fireAxe(p, "r");
  return finish(p);
}

export function doctor() {
  const p = begin({ name: "Doctor", woman: true, tone: [[154, 98, 70], [116, 70, 52]], hair: [46, 30, 34], lip: [138, 70, 60], tall: 1.01,
    colours: { teal: [46, 128, 134], navy: [52, 62, 94], silver: [178, 186, 196], shade: [184, 188, 198], board: [164, 112, 66] } });
  holdArm(p, "l", { forward: 4, bend: 84, turnIn: 16, out: 6 });
  face(p); bun(p); glasses(p, "dark");
  // A teal top and navy trousers; over them the long white coat, open.
  const rows = [[1.53, 2.0], [1.475, 1.85], [1.41, 1.5], [1.31, 1.05], [1.19, 0.62], [1.1, 0.55], [1.0, 0.55]];
  front(p, rows.map(([y]) => [y, 0]), "teal", { off: 0.008 });
  front(p, rows, "white", { off: 0.022, lapel: "shade", wide: [0.45, 1.0, 0.95, 0.75, 0.35, 0.3, 0.3] });
  for (const s of [1, -1]) {
    // Pockets low on the coat.
    const at = onTrunk(s * 2.1, p.h(0.93), 0.03, p.table); p.put(block([at[0] * 1.08, p.h(0.82), at[2] + 0.012], [0.042, 0.046, 0.007], "white", s > 0 ? "thigh_l" : "thigh_r", { cut: 0.1 }), block([at[0] * 1.08, p.h(0.82) + 0.046, at[2] + 0.016], [0.046, 0.008, 0.008], "shade", s > 0 ? "thigh_l" : "thigh_r", { cut: 0.2 }));
  }
  button(p, 0.55, 1.08, "dark", { off: 0.027 }); button(p, 0.6, 1.0, "dark", { off: 0.027 });
  skirt(p, [[1.04, 0.012], [0.93, 0.024], [0.74, 0.04, 0.32], [0.5, 0.042, 0.34]], "white", { open: true, lining: "shade" });
  // Chest pocket with two pens and a name card.
  patch(p, [[1.29, 1.5, 3], [1.19, 1.55, 3]], "white", { off: 0.026, thick: 0.006 }); patch(p, [[1.305, 1.5, 3], [1.287, 1.5, 3]], "shade", { off: 0.03, thick: 0.007 });
  button(p, 1.9, 1.32, "teal", { off: 0.036, r: 0.006, high: 0.026 }); button(p, 2.35, 1.318, "dark", { off: 0.036, r: 0.006, high: 0.024 });
  patch(p, [[1.33, -2.8, -1.7], [1.27, -2.8, -1.7]], "teal", { off: 0.026, thick: 0.006 }); patch(p, [[1.312, -2.65, -1.85], [1.288, -2.65, -1.85]], "white", { off: 0.031, thick: 0.004 });
  arms(p, [[0.02, 0.012, "white"], [0.25, 0.015, "white"], [0.96, 0.012, "white"], [1.3, 0.014, "white"], [1.76, 0.013, "white"], [1.77, 0.019, "shade"], [1.9, 0.017, "shade"], [1.905, 0.002, "skin"], [1.97, 0, "skin"]]);
  hands(p, { left: "fist", right: "open" });
  trousers(p, "navy", { fit: 0.01, waist: 1.02, end: 1.9 });
  shoes(p, { upper: "white", sole: "shade", toe: "white", stripe: "teal", high: 0.11, thick: 0.03 });
  stethoscope(p); clipboard(p);
  return finish(p);
}

export function nurse() {
  const p = begin({ name: "Nurse", tone: [[226, 174, 126], [186, 130, 92]], hair: [44, 34, 36], wide: 1.04, tall: 0.985,
    colours: { blue: [94, 136, 204], navy: [56, 78, 134], red: [200, 66, 60], silver: [182, 190, 202] } });
  holdArm(p, "r", { out: 9, bend: 8 });
  face(p, { brow: 0.95, frown: 0.1 }); cap(p); scrubCap(p, "navy", "blue");
  // Scrubs: a loose top with a V-neck, short sleeves, a drawn string at the waist.
  const rows = [[1.53, 1.5], [1.47, 1.05], [1.39, 0.03], [1.31, 0], [1.19, 0], [1.1, 0], [1.0, 0]];
  front(p, rows.slice(0, 4).map(([y]) => [y, 0]), "skin", { off: 0.006 });
  front(p, rows, "blue", { off: 0.02, lapel: "navy", wide: [0.32, 0.4, 0.3] });
  skirt(p, [[1.08, 0.016], [0.95, 0.03], [0.86, 0.032]], "blue", { lining: "navy" });
  pocket(p, 2.1, 1.3, "blue", { flap: "navy", off: 0.026 });
  buttons(p, [1.295], "silver", { u: 1.85, off: 0.042, r: 0.006 }); buttons(p, [1.3], "red", { u: 2.4, off: 0.042, r: 0.006 });
  for (const s of [1, -1]) pocket(p, s * 1.6, 0.98, "blue", { flap: "navy", off: 0.036, wide: 0.75 });
  // A name card on a ribbon.
  for (const [a, b] of [[1.9, 2.2], [-2.2, -1.9]]) patch(p, [[1.5, a, b], [1.2, -2.0, -1.75]], "navy", { off: 0.03, thick: 0.004, steps: 1 });
  patch(p, [[1.2, -2.5, -1.2], [1.11, -2.5, -1.2]], "white", { off: 0.034, thick: 0.008 }); patch(p, [[1.165, -2.3, -1.4], [1.148, -2.3, -1.4]], "navy", { off: 0.04, thick: 0.004 });
  // The mask, pulled down under the chin.
  p.put(block([0, 1.514, 0.092], [0.052, 0.03, 0.012], "white", "neck", { cut: 0.3 }), block([0, 1.516, 0.105], [0.05, 0.003, 0.003], "silver", "neck"));
  for (const s of [1, -1]) p.put(tube([[s * 0.048, 1.53, 0.09], [s * 0.078, 1.575, 0.04], [s * 0.09, 1.66, 0.0]], 0.004, "white", "neck", { n: 3 }));
  arms(p, [[-0.34, -0.004, "blue"], [0.1, 0.016, "blue"], [0.62, 0.02, "blue"], [0.74, 0.024, "navy"], [0.83, 0.022, "navy"], [0.835, 0.002, "skin"], [1.04, 0, "skin"], [1.24, 0, "skin"], [1.56, 0, "skin"], [1.82, 0.001, "dark"], [1.88, 0.009, "dark"], [1.93, 0.008, "skin"], [1.97, 0, "skin"]]);
  hands(p, { left: "open", right: "fist" });
  trousers(p, "blue", { fit: 0.022, cuff: "navy", end: 1.92 });
  shoes(p, { upper: "white", sole: "silver", toe: "white", stripe: "red", lace: "navy", high: 0.11 });
  caseBag(p, "r", { colour: "red", trim: "dark", lock: "silver", size: [0.06, 0.105, 0.15], turn: 0.75, mark: "white" });
  return finish(p);
}
