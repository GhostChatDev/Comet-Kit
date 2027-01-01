// The student, the runner and the teacher.
import { block, onTrunk } from "./wear.js";
import { begin, finish, face, shell, patch, skirt, arms, hands, holdArm } from "./modern-base.js";
import { trousers, legs, shoes, belly, tube, turnedShape } from "./modern-wear.js";
import { neckband, collar, front, buttons } from "./modern-tops.js";
import { curls, ponytail, bob, glasses } from "./modern-hair.js";
import { cup, phone, books, apple, backpack } from "./modern-bags.js";

export function student() {
  const p = begin({ name: "Student", woman: true, tone: [[128, 80, 58], [96, 58, 44]], hair: [42, 28, 32], lip: [128, 62, 58], wide: 1.08, tall: 0.975,
    colours: { mustard: [234, 170, 42], jeans: [80, 114, 160], plum: [122, 66, 112], coral: [228, 100, 80] } });
  holdArm(p, "r", { forward: 8, bend: 76, turnIn: 24, out: 6 });
  face(p); curls(p, { high: 1.6, size: 1.08 });
  // A big hoodie with its pocket, strings and hood.
  shell(p, { off: 0.026, colour: "mustard" });
  skirt(p, [[1.06, 0.026], [0.94, 0.036], [0.86, 0.034], [0.855, 0.026], [0.82, 0.022]], (r) => (r === 3 ? "plum" : "mustard"), { lining: "plum" });
  patch(p, [[1.1, -1.4, 1.4], [1.0, -2.2, 2.2], [0.91, -2.0, 2.0]], "mustard", { off: 0.046, thick: 0.014, steps: 6 });
  for (const s of [1, -1]) { patch(p, [[1.09, s * 1.45, s * 1.65], [1.0, s * 2.2, s * 2.45]], "plum", { off: 0.062, thick: 0.004, steps: 1 }); p.put(tube([[s * 0.026, p.h(1.47), 0.09], [s * 0.036, p.h(1.39), 0.138], [s * 0.038, p.h(1.26), 0.175]], 0.0055, "white", "chest", { n: 4 }), tube([[s * 0.038, p.h(1.26), 0.175], [s * 0.038, p.h(1.22), 0.172]], 0.0085, "plum", "chest", { n: 4 })); }
  neckband(p, "mustard", { high: 0.03, wide: 1.45 });
  // The hood, down on her shoulders.
  p.put(turnedShape([0, p.h(1.37), -0.11], [[0.05, -0.02, 0.022, 0.0], [0.1, 0.035, 0.05, 0.0], [0.11, 0.09, 0.058, 0.008], [0.085, 0.12, 0.052, 0.022]], "mustard", "chest", { n: 9 }), turnedShape([0, p.h(1.37), -0.092], [[0.072, 0.118, 0.038], [0.05, 0.128, 0.026]], "plum", "chest", { n: 9 }));
  // Headphones round her neck.
  const y = p.h(1.475); p.put(tube([[-0.078, y - 0.006, 0.062], [-0.092, y + 0.022, -0.012], [-0.062, y + 0.038, -0.068], [0, y + 0.042, -0.086], [0.062, y + 0.038, -0.068], [0.092, y + 0.022, -0.012], [0.078, y - 0.006, 0.062]], 0.011, "dark", "chest", { n: 5 }));
  for (const s of [1, -1]) p.put(tube([[s * 0.092, y - 0.02, 0.064], [s * 0.074, y - 0.024, 0.1]], [0.038, 0.034], "coral", "chest", { n: 8 }), tube([[s * 0.072, y - 0.025, 0.103], [s * 0.066, y - 0.027, 0.115]], [0.028, 0.02], "dark", "chest", { n: 8 }));
  arms(p, [[0.02, 0.022, "mustard"], [0.3, 0.03, "mustard"], [0.9, 0.026, "mustard"], [1.3, 0.032, "mustard"], [1.72, 0.03, "mustard"], [1.76, 0.014, "plum"], [1.92, 0.012, "plum"], [1.93, 0, "skin"], [1.97, 0, "skin"]]);
  hands(p, { left: "open", right: "fist" });
  trousers(p, "jeans", { fit: 0.014, end: 1.76 });
  legs(p, [[1.68, 0.016, "jeans"], [1.69, 0.028, "jeans"], [1.8, 0.028, "jeans"], [1.81, 0.008, "white"], [1.98, 0.008, "white"]]);
  shoes(p, { upper: "coral", sole: "white", toe: "white", lace: "white", stripe: "white", high: 0.125, thick: 0.044, broad: 1.2 });
  backpack(p, { cloth: "plum", pocketColour: "coral" }); phone(p, "r", { shell: "plum", screen: "white" });
  return finish(p);
}

export function runner() {
  const p = begin({ name: "Runner", woman: true, tone: [[180, 116, 80], [140, 86, 60]], hair: [56, 34, 30], lip: [160, 76, 68], wide: 1.02, tall: 1.02,
    colours: { coral: [238, 90, 86], teal: [34, 110, 130], lime: [198, 228, 66] } });
  holdArm(p, "r", { forward: 2, bend: 48, out: 8 });
  face(p, { look: 0.2 }); ponytail(p, { tie: "lime", end: -0.45 });
  p.put(turnedShape([p.H.at[0], p.H.at[1], p.H.at[2]], [[0.405 * p.H.high, 0.74 * p.H.high, 0.54 * p.H.high, -0.045 * p.H.high], [0.41 * p.H.high, 0.86 * p.H.high, 0.54 * p.H.high, -0.06 * p.H.high]], "coral", "head", { n: 12, top: false, bottom: false }));
  // A sports top, bare middle, shorts.
  shell(p, { off: 0.004, colour: (r, k) => (r < 2 ? (k === 2 ? "coral" : "skin") : r < 4 ? "coral" : "skin") });
  belly(p, [[1.215, 0.007], [1.19, 0.009], [1.19, 0.002]], "white", { bottom: false });
  patch(p, [[1.165, -1.9, 1.9], [1.06, -1.9, 1.9]], "white", { off: 0.022, thick: 0.006, steps: 5 });
  for (const x of [-0.03, 0.004, 0.034]) p.put(block([x, p.h(1.112), 0.102], [x ? 0.009 : 0.005, 0.026, 0.003], "dark", "spine"));
  belly(p, [[1.04, 0.01], [1.0, 0.016], [0.93, 0.014], [0.86, 0.01]], "teal"); belly(p, [[1.045, 0.014], [1.02, 0.017]], "coral", { bottom: false });
  legs(p, [[-0.08, 0.004, "teal"], [0.2, 0.014, "teal"], [0.56, 0.018, "teal"], [0.6, 0.02, "lime"], [0.66, 0.018, "lime"], [0.665, 0.001, "skin"], [0.8, 0, "skin"], [1.02, 0, "skin"], [1.32, 0, "skin"], [1.66, 0.001, "white"], [1.68, 0.008, "coral"], [1.74, 0.008, "white"], [1.99, 0.008, "white"]]);
  arms(p, [[0.02, 0, "skin"], [0.22, 0, "skin"], [0.48, 0.001, "skin"], [0.96, 0, "skin"], [1.24, 0, "skin"], [1.76, 0.001, "white"], [1.79, 0.008, "white"], [1.93, 0.007, "skin"], [1.97, 0, "skin"]]);
  p.put(block([0.245, p.h(1.262), 0.028], [0.02, 0.048, 0.034], "dark", "upperarm_l", { x: [0.77, 0.64, 0], y: [-0.64, 0.77, 0], cut: 0.2 }), block([0.262, p.h(1.273), 0.028], [0.006, 0.036, 0.024], "teal", "upperarm_l", { x: [0.77, 0.64, 0], y: [-0.64, 0.77, 0] }));
  hands(p, { left: "open", right: "fist" });
  shoes(p, { upper: "lime", sole: "white", toe: "lime", lace: "dark", stripe: "coral", high: 0.11, thick: 0.042, broad: 1.12 });
  cup(p, "r", { bottle: true, body: "white", band: "teal", lid: "coral" });
  return finish(p);
}

export function teacher() {
  const p = begin({ name: "Teacher", woman: true, tone: [[234, 178, 142], [192, 128, 102]], hair: [134, 78, 56], lip: [182, 84, 80], wide: 1.08, tall: 0.99,
    colours: { forest: [64, 118, 90], plum: [124, 62, 68], red: [192, 56, 48], blue: [72, 114, 168], leather: [134, 88, 54] } });
  holdArm(p, "l", { forward: 4, bend: 86, turnIn: 14, out: 8 }); holdArm(p, "r", { forward: 6, bend: 70, turnIn: 6, out: 8 });
  face(p); bob(p); glasses(p, "leather", { round: true });
  // A long cardigan over a blouse, a pleated skirt, dark tights.
  const rows = [[1.53, 1.7], [1.475, 1.55], [1.41, 1.2], [1.31, 0.7], [1.19, 0.04], [1.1, 0], [1.0, 0]];
  front(p, rows.map(([y]) => [y, 0]), "white", { off: 0.008 });
  collar(p, "white", { off: 0.016 });
  front(p, rows, "forest", { off: 0.022, lapel: "forest", wide: [0.45, 0.95, 0.9, 0.7, 0.1] });
  buttons(p, [1.15, 1.07, 0.99], "leather", { off: 0.032, r: 0.009 });
  skirt(p, [[1.05, 0.006], [0.94, 0.016], [0.8, 0.04, 0.45], [0.58, 0.04, 0.55]], (r, k) => (r > 0 && k % 2 ? "red" : "plum"), { lining: "dark" });
  skirt(p, [[1.04, 0.022], [0.93, 0.038], [0.8, 0.06, 0.45], [0.73, 0.064, 0.5]], "forest", { open: true });
  for (const s of [1, -1]) { const at = onTrunk(s * 2.2, p.h(0.93), 0.045, p.table); p.put(block([at[0] * 1.14, p.h(0.83), at[2] + 0.018], [0.038, 0.04, 0.008], "forest", s > 0 ? "thigh_l" : "thigh_r", { cut: 0.1 }), block([at[0] * 1.14, p.h(0.83) + 0.042, at[2] + 0.022], [0.042, 0.008, 0.01], "leather", s > 0 ? "thigh_l" : "thigh_r", { cut: 0.2 })); }
  arms(p, [[0.02, 0.014, "forest"], [0.3, 0.018, "forest"], [0.96, 0.016, "forest"], [1.5, 0.018, "forest"], [1.78, 0.02, "forest"], [1.79, 0.028, "forest"], [1.9, 0.026, "forest"], [1.91, 0.002, "skin"], [1.97, 0, "skin"]]);
  hands(p, { left: "fist", right: "open" });
  legs(p, [[-0.04, -0.008, "dark"], [0.42, -0.004, "dark"], [1.02, 0.001, "dark"], [1.32, 0.001, "dark"], [2.04, 0.001, "dark"]]);
  shoes(p, { upper: "leather", sole: "dark", toe: "leather", high: 0.085, thick: 0.024, heel: 0.03 });
  books(p, ["blue", "red", "forest"]); apple(p, "r", { leaf: "forest" });
  return finish(p);
}
