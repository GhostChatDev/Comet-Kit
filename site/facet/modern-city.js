// The officer, the office worker and the delivery rider.
import { block, disc, onTrunk } from "./wear.js";
import { begin, finish, face, shell, patch, skirt, arms, hands, holdArm } from "./modern-base.js";
import { trousers, legs, shoes, belt, tube } from "./modern-wear.js";
import { neckband, collar, front, buttons, pocket, pouch } from "./modern-tops.js";
import { shortHair, beard, ponytail, glasses } from "./modern-hair.js";
import { peakedCap, bikeHelmet } from "./modern-hats.js";
import { torch } from "./modern-tools.js";
import { caseBag, cup, phone, parcel, boxBag } from "./modern-bags.js";

export function officer() {
  const p = begin({ name: "Officer", woman: true, tone: [[242, 192, 160], [206, 140, 118]], hair: [208, 160, 90], lip: [196, 96, 92], wide: 1.08, tall: 1.02,
    colours: { navy: [50, 66, 108], blue: [112, 156, 208], silver: [184, 192, 206], gold: [224, 176, 64] } });
  holdArm(p, "r", { out: 7, bend: 24 });
  face(p, { look: 0.45 }); ponytail(p, { tie: "dark", end: 0.02, hat: true }); peakedCap(p, { cloth: "navy", band: "blue", peakColour: "dark", badge: "gold" });
  // Uniform shirt with a tie, shoulder boards, our own six-cornered badge.
  shell(p, { off: 0.012, colour: "navy" }); collar(p, "navy", { off: 0.02 });
  patch(p, [[1.5, -0.4, 0.4], [1.46, -0.16, 0.16], [1.2, -0.28, 0.28], [1.15, -0.02, 0.02]], "dark", { off: 0.024, thick: 0.006, steps: 1 });
  buttons(p, [1.29], "gold", { off: 0.034, r: 0.007 }); buttons(p, [1.44, 1.36, 1.1], "silver", { u: 0.5, off: 0.02, r: 0.006 });
  for (const s of [1, -1]) { pocket(p, s * 2.0, 1.27, "navy", { off: 0.018, wide: 0.7, high: 0.07 }); const how = { x: [0.93, -s * 0.37, 0], y: [s * 0.37, 0.93, 0], cut: 0.25 }; p.put(block([s * 0.104, 1.402, -0.022], [0.027, 0.006, 0.036], "blue", "chest", how), block([s * 0.118, 1.403, -0.022], [0.006, 0.008, 0.018], "gold", "chest", how)); }
  const badge = onTrunk(2.0, p.h(1.345), 0.03, p.table); p.put(disc(badge, [0.25, 0.1, 1], [[0.027, -0.006], [0.029, 0.006], [0.018, 0.012], [0.008, 0.016]], (r) => (r === 1 ? "silver" : "gold"), "chest", { n: 6 }));
  patch(p, [[1.3, -2.6, -1.4], [1.275, -2.6, -1.4]], "gold", { off: 0.024, thick: 0.006 });
  // The radio on her shoulder, its cord down to the belt.
  const r = [-0.092, p.h(1.43), 0.098]; p.put(block(r, [0.027, 0.04, 0.018], "dark", "chest", { cut: 0.2 }), block([r[0], r[1] - 0.008, r[2] + 0.02], [0.016, 0.015, 0.004], "silver", "chest"), tube([[r[0] + 0.015, r[1] + 0.035, r[2]], [r[0] + 0.015, r[1] + 0.085, r[2] - 0.006]], [0.006, 0.004], "dark", "chest", { n: 4 }), tube([[r[0] - 0.02, r[1] - 0.03, r[2]], [-0.15, p.h(1.3), 0.08], [-0.13, p.h(1.13), 0.085], [-0.14, p.h(1.02), 0.06]], 0.005, "dark", "chest", { n: 3 }));
  arms(p, [[0.02, 0.01, "navy"], [0.3, 0.014, "navy"], [0.7, 0.016, "navy"], [0.72, 0.022, "blue"], [0.82, 0.021, "blue"], [0.825, 0.002, "skin"], [1.24, 0, "skin"], [1.5, 0, "skin"], [1.97, 0, "skin"]]);
  hands(p, { left: "open", right: "fist" });
  trousers(p, "navy", { fit: 0.016, waist: 1.0, tuck: 1.57 });
  belt(p, "dark", "gold", { y: 0.99, off: 0.03 });
  pouch(p, 2.1, 0.93, [0.04, 0.052, 0.024], "dark", { off: 0.04 }); pouch(p, 3.6, 0.95, [0.028, 0.04, 0.022], "dark"); pouch(p, -3.4, 0.94, [0.045, 0.058, 0.026], "dark"); pouch(p, -5.4, 0.96, [0.03, 0.04, 0.022], "dark");
  legs(p, [[1.56, 0.022, "dark"], [1.6, 0.03, "dark"], [1.98, 0.024, "dark"]]);
  shoes(p, { upper: "dark", sole: "dark", toe: "dark", lace: "silver", high: 0.13, thick: 0.04, broad: 1.12 });
  torch(p, "r", { light: "gold" });
  return finish(p);
}

export function clerk() {
  const p = begin({ name: "Office worker", tone: [[136, 86, 60], [102, 62, 46]], hair: [40, 28, 28], wide: 1.0, tall: 1.03,
    colours: { suit: [88, 100, 128], lapel: [66, 76, 100], red: [184, 48, 52], leather: [150, 96, 54], silver: [184, 192, 204], card: [204, 160, 104] } });
  holdArm(p, "l", { out: 10, bend: 6 }); holdArm(p, "r", { forward: 2, bend: 82, turnIn: 14, out: 4 });
  face(p, { brow: 1.0, frown: 0.2 }); shortHair(p, "part"); beard(p, "moustache"); glasses(p, "dark");
  // The shirt, its tie and two collar points; over them the jacket, open to a V with flat lapels.
  const rows = [[1.53, 1.55], [1.475, 1.45], [1.41, 1.15], [1.31, 0.66], [1.19, 0.04], [1.1, 0], [1.0, 0]];
  front(p, rows.map(([y]) => [y, 0]), "white", { off: 0.008 });
  patch(p, [[1.475, -0.3, 0.3], [1.445, -0.17, 0.17], [1.41, -0.2, 0.2], [1.31, -0.3, 0.3], [1.19, -0.36, 0.36], [1.13, -0.02, 0.02]], "red", { off: 0.014, thick: 0.007, steps: 1 });
  collar(p, "white", { off: 0.022 });
  front(p, rows, "suit", { off: 0.022, lapel: "lapel", wide: [0.45, 1.15, 0.95, 0.75, 0.12] });
  patch(p, [[1.33, 1.9, 2.8], [1.31, 1.9, 2.8]], "lapel", { off: 0.028, thick: 0.006 }); patch(p, [[1.36, 2.05, 2.35], [1.33, 1.95, 2.65]], "white", { off: 0.027, thick: 0.006, steps: 1 });
  buttons(p, [1.12, 1.045], "dark", { u: 0.2, off: 0.024, r: 0.01 });
  skirt(p, [[1.04, 0.012], [0.93, 0.026], [0.83, 0.028, 0.1]], "suit", { lining: "lapel" });
  for (const s of [1, -1]) patch(p, [[0.945, s * 1.3, s * 2.8], [0.917, s * 1.3, s * 2.8]], "lapel", { off: 0.04, thick: 0.007 });
  patch(p, [[1.03, -0.05, 0.05], [0.84, -0.2, 0.2]], "lapel", { off: 0.028, thick: 0.004, steps: 1 });
  arms(p, [[-0.34, -0.008, "suit"], [0.08, 0.014, "suit"], [0.64, 0.012, "suit"], [1.04, 0.012, "suit"], [1.56, 0.012, "suit"], [1.84, 0.014, "suit"], [1.85, 0.004, "white"], [1.93, 0.007, "white"], [1.95, 0, "skin"]]);
  hands(p, { left: "fist", right: "fist", size: 1.04 });
  trousers(p, "suit", { fit: 0.01 });
  shoes(p, { upper: "dark", sole: "dark", toe: "dark", high: 0.1, thick: 0.028 });
  caseBag(p, "l", { colour: "leather", trim: "dark", lock: "silver", size: [0.045, 0.12, 0.175], turn: 0.7 });
  cup(p, "r", { body: "white", band: "card", lid: "dark" });
  return finish(p);
}

export function rider() {
  const p = begin({ name: "Delivery rider", tone: [[206, 142, 98], [162, 102, 70]], hair: [38, 28, 30], wide: 1.02, tall: 0.975,
    colours: { green: [36, 164, 122], orange: [240, 122, 36], grey: [76, 82, 98], card: [196, 148, 92], tape: [228, 200, 148] } });
  holdArm(p, "l", { forward: 4, bend: 84, turnIn: 4, out: 12 }); holdArm(p, "r", { forward: 8, bend: 78, turnIn: 22, out: 4 });
  face(p, { brow: 1.0, frown: 0.1 }); shortHair(p, "hat"); beard(p, "moustache");
  // A zipped windbreaker in flat rings: a grey yoke, a pale band.
  front(p, [1.53, 1.47, 1.39].map((y) => [y, 0]), "grey", { off: 0.022 });
  front(p, [1.39, 1.31, 1.22, 1.175, 1.08, 1.0].map((y) => [y, 0]), "green", { off: 0.022 });
  front(p, [[1.22, 0], [1.175, 0]], "white", { off: 0.027 });
  skirt(p, [[1.04, 0.018], [0.94, 0.028], [0.87, 0.024]], (r) => (r === 1 ? "grey" : "green"), { lining: "grey" });
  neckband(p, "green", { high: 0.045, wide: 1.06 });
  patch(p, [[1.5, -0.12, 0.12], [1.3, -0.12, 0.12], [1.08, -0.12, 0.12], [0.94, -0.12, 0.12]], "white", { off: 0.036, thick: 0.006, steps: 1 });
  p.put(block(onTrunk(0, 1.42, 0.05, p.table), [0.008, 0.022, 0.006], "orange", "chest", { cut: 0.2 }));
  for (const s of [1, -1]) pocket(p, s * 2.1, 1.07, "green", { flap: "grey", off: 0.028, wide: 0.65, high: 0.075 });
  arms(p, [[-0.34, -0.006, "grey"], [0.08, 0.016, "grey"], [0.45, 0.018, "green"], [1.04, 0.018, "green"], [1.4, 0.02, "green"], [1.5, 0.022, "white"], [1.6, 0.02, "green"], [1.82, 0.022, "green"], [1.83, 0.012, "grey"], [1.93, 0.01, "grey"], [1.94, 0, "skin"]]);
  hands(p, { left: "fist", right: "fist", colour: "grey" });
  trousers(p, "grey", { fit: 0.018, cuff: "dark", end: 1.86 });
  for (const s of ["l", "r"]) { const x = (s === "l" ? 1 : -1) * 0.188; p.put(block([x, 0.66, -0.0], [0.026, 0.085, 0.055], "grey", `thigh_${s}`, { cut: 0.2 }), block([x * 1.05, 0.735, 0], [0.026, 0.02, 0.06], "dark", `thigh_${s}`, { cut: 0.25 })); }
  legs(p, [[1.84, 0.006, "white"], [1.98, 0.008, "white"]]);
  shoes(p, { upper: "orange", sole: "white", toe: "orange", lace: "white", stripe: "white", high: 0.115, thick: 0.036, broad: 1.12 });
  bikeHelmet(p, "orange", "dark", "dark"); boxBag(p, { cloth: "green", stripe: "orange" });
  parcel(p); phone(p, "r", { screen: "green" });
  return finish(p);
}
