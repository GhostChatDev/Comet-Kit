// The student, the brawler, the bodyguard and the kick fighter: fighters from the streets of a city.
import { block, onTrunk } from "./wear.js";
import { placer } from "./hero-head.js";
import { begin, finish, face, shell, patch, skirt, arms, hands } from "./modern-base.js";
import { trousers, legs, shoes, belt, belly, tube } from "./modern-wear.js";
import { neckband, collar, front, buttons, pocket } from "./modern-tops.js";
import { shortHair, cap, beard, ponytail, glasses } from "./modern-hair.js";
import { frogs, sash, wrapped, wideTrousers } from "./martial-kit.js";

export function disciple() {
  const p = begin({ name: "Kung fu student", tone: [[222, 160, 116], [176, 116, 84]], hair: [44, 34, 36], wide: 0.98, tall: 0.99,
    colours: { ochre: [196, 136, 62], deep: [150, 94, 46], red: [172, 50, 42], ink: [58, 62, 76] } });
  face(p, { brow: 1.1, frown: 0.7 }); shortHair(p, "quiff");
  // A short jacket with a standing collar and knotted buttons, open at the neck over a white shirt.
  const rows = [[1.53, 1.1], [1.47, 0.9], [1.41, 0.62], [1.33, 0.04], [1.2, 0], [1.08, 0], [1.0, 0]];
  front(p, rows.map(([y]) => [y, 0]), "white", { off: 0.008 }); neckband(p, "white", { high: 0.012, wide: 0.98 });
  front(p, rows, "ochre", { off: 0.022, lapel: "deep", wide: [0.5, 0.5, 0.45, 0.1] });
  skirt(p, [[1.04, 0.018], [0.93, 0.036], [0.85, 0.062, 0.3], [0.825, 0.064, 0.3]], (r) => (r === 2 ? "deep" : "ochre"), { lining: "deep" });
  patch(p, [[1.33, -0.1, 0.1], [1.0, -0.1, 0.1]], "deep", { off: 0.026, thick: 0.006, steps: 1 });
  frogs(p, [1.3, 1.22, 1.14, 1.06], "red", { off: 0.032 });
  sash(p, "red", "white", { top: 1.01, low: 0.935, off: 0.044, u: 0.9, long: 0.33 });
  arms(p, [[-0.34, -0.006, "ochre"], [0.08, 0.018, "ochre"], [0.6, 0.022, "ochre"], [1.0, 0.024, "ochre"], [1.12, 0.03, "deep"], [1.24, 0.03, "deep"], [1.245, 0.002, "skin"], ...wrapped(1.56, "white", "ink")]);
  hands(p, { left: "fist", right: "fist" });
  wideTrousers(p, "ink", { full: 0.034, end: 1.8, top: 0.2 });
  legs(p, [[1.78, 0.006, "white"], [1.98, 0.008, "white"]]);
  shoes(p, { upper: "ink", sole: "white", toe: "ink", high: 0.085, thick: 0.026 });
  return finish(p);
}

export function brawler() {
  const p = begin({ name: "Street brawler", tone: [[204, 140, 104], [158, 100, 76]], hair: [64, 42, 38], wide: 1.2, tall: 1.06,
    colours: { rust: [158, 62, 44], ink: [66, 82, 96], olive: [98, 96, 66], leather: [112, 76, 52], silver: [184, 188, 196] } });
  face(p, { brow: 1.5, frown: 1 }); beard(p, "full");
  // One stripe of hair over a shaved head.
  const to = placer(p.H); p.put([[0.86, 0.38], [1.02, 0.2], [1.09, -0.06], [1.03, -0.34], [0.84, -0.54]].map(([y, z], i, all) => i < all.length - 1 && tube([to([0, y, z]), to([0, all[i + 1][0], all[i + 1][1]])], 0.024, "hair", "head", { n: 6 })).filter(Boolean));
  // A tank top, a chain, ink on both arms.
  shell(p, { off: 0.0, colour: "skin" });
  front(p, [[1.5, 1.95], [1.45, 1.6], [1.39, 1.15], [1.33, 0.6], [1.3, 0], [1.18, 0], [1.04, 0]], "rust", { off: 0.014, lapel: "leather", wide: [0.14, 0.14, 0.16, 0.2, 0.3] });
  belly(p, [[1.05, 0.012], [0.93, 0.02], [0.91, 0.02]], "rust");
  p.put(tube([-2.4, -1.5, -0.7, 0, 0.7, 1.5, 2.4].map((u) => onTrunk(u, p.h(1.5 - 0.13 * (1 - (u / 2.4) ** 2)), 0.02, p.table)), 0.006, "silver", "chest", { n: 4 }));
  arms(p, [[0.02, 0, "skin"], [0.22, 0.001, "ink"], [0.34, 0.001, "skin"], [0.39, 0.001, "ink"], [0.62, 0.001, "skin"], [0.66, 0.001, "ink"], [0.86, 0, "skin"], [1.06, 0, "skin"], [1.2, 0.001, "ink"], [1.34, 0.001, "skin"], [1.38, 0.001, "ink"], [1.5, 0, "skin"], ...wrapped(1.6, "white", "leather")]);
  hands(p, { left: "fist", right: "fist", size: 1.2 });
  trousers(p, "olive", { fit: 0.022, waist: 0.98, tuck: 1.6 });
  for (const s of [1, -1]) p.put(block([s * 0.222, 0.66, 0.0], [0.024, 0.08, 0.055], "olive", s > 0 ? "thigh_l" : "thigh_r", { cut: 0.2 }), block([s * 0.228, 0.735, 0], [0.026, 0.02, 0.06], "leather", s > 0 ? "thigh_l" : "thigh_r", { cut: 0.25 }));
  belt(p, "leather", "silver", { y: 0.965, off: 0.032 });
  legs(p, [[1.56, 0.026, "leather"], [1.62, 0.034, "leather"], [1.98, 0.026, "leather"]]);
  shoes(p, { upper: "leather", sole: "dark", toe: "leather", lace: "white", high: 0.135, thick: 0.044, broad: 1.16 });
  return finish(p);
}

export function bodyguard() {
  const p = begin({ name: "Bodyguard", tone: [[150, 98, 70], [112, 70, 52]], hair: [34, 28, 32], wide: 1.12, tall: 1.05,
    colours: { suit: [52, 54, 68], lapel: [36, 36, 48], red: [170, 40, 44], silver: [188, 192, 202] } });
  face(p, { brow: 1.2, frown: 0.8 }); cap(p); beard(p, "short"); glasses(p, "dark");
  const to = placer(p.H), high = p.H.high;
  for (const s of [1, -1]) p.put(block(to([s * 0.15, 0.495, 0.458]), [0.088 * high, 0.06 * high, 0.008 * high], "dark", "head", { cut: 0.15, x: [0.985, 0, -s * 0.17], z: [s * 0.17, 0, 0.985] }));
  // A cord from the ear into the collar.
  p.put(tube([to([-0.345, 0.47, -0.04]), to([-0.34, 0.2, -0.16]), to([-0.25, -0.02, -0.2]), to([-0.28, -0.2, -0.16])], 0.0034, "white", "head", { n: 3 }));
  const rows = [[1.53, 1.5], [1.475, 1.35], [1.41, 1.05], [1.31, 0.62], [1.19, 0], [1.1, 0], [1.0, 0]];
  front(p, rows.map(([y]) => [y, 0]), "white", { off: 0.008 });
  patch(p, [[1.475, -0.26, 0.26], [1.445, -0.14, 0.14], [1.31, -0.24, 0.24], [1.19, -0.3, 0.3]], "red", { off: 0.014, thick: 0.007, steps: 1 }); collar(p, "white", { off: 0.022 });
  front(p, rows, "suit", { off: 0.024, lapel: "lapel", wide: [0.5, 1.2, 1.0, 0.75, 0.12] });
  buttons(p, [1.15, 1.06], "silver", { u: 0.2, off: 0.026, r: 0.009 });
  skirt(p, [[1.04, 0.014], [0.93, 0.036], [0.82, 0.056, 0.16]], "suit", { lining: "lapel" });
  for (const s of [1, -1]) pocket(p, s * 2.05, 0.955, "suit", { flap: "lapel", off: 0.04, wide: 0.72, high: 0.05 });
  patch(p, [[1.36, 2.0, 2.4], [1.325, 1.9, 2.7]], "red", { off: 0.03, thick: 0.006, steps: 1 });
  arms(p, [[-0.34, -0.006, "suit"], [0.08, 0.018, "suit"], [0.64, 0.016, "suit"], [1.04, 0.016, "suit"], [1.84, 0.016, "suit"], [1.85, 0.005, "white"], [1.93, 0.008, "white"], [1.95, 0, "skin"]]);
  hands(p, { left: "fist", right: "fist", size: 1.14, colour: "lapel" });
  trousers(p, "suit", { fit: 0.014 }); shoes(p, { upper: "dark", sole: "dark", toe: "dark", high: 0.1, thick: 0.03 });
  return finish(p);
}

export function kicker() {
  const p = begin({ name: "Kick fighter", woman: true, tone: [[232, 176, 134], [186, 126, 96]], hair: [52, 36, 40], lip: [178, 82, 74], wide: 1.02, tall: 1.01,
    colours: { teal: [44, 104, 108], deep: [28, 66, 74], amber: [226, 142, 48], sand: [188, 168, 136] } });
  face(p, { look: 0.5 }); ponytail(p, { tie: "amber", end: -0.55 });
  // A short jacket, open over a cropped shirt; loose sand trousers with a teal stripe.
  shell(p, { off: 0.006, colour: (r) => (r < 4 ? "dark" : "skin") });
  front(p, [[1.53, 1.5], [1.47, 1.35], [1.38, 1.2], [1.28, 1.15], [1.18, 1.25]], "teal", { off: 0.036, lapel: "deep", wide: [0.35, 0.4, 0.3, 0.25, 0.25] });
  front(p, [[1.18, 1.25], [1.165, 1.25], [1.12, 1.35]], "amber", { off: 0.032 }); neckband(p, "deep", { high: 0.034, wide: 1.3 });
  patch(p, [[1.4, 5.6, 8.4], [1.37, 5.2, 8.8], [1.27, 5.2, 8.8], [1.24, 5.6, 8.4]], "amber", { off: 0.04, thick: 0.006, steps: 4 });
  arms(p, [[0.02, 0.016, "teal"], [0.3, 0.026, "teal"], [0.44, 0.026, "amber"], [0.52, 0.026, "teal"], [0.95, 0.026, "teal"], [1.08, 0.03, "deep"], [1.2, 0.028, "deep"], [1.21, 0.002, "skin"], ...wrapped(1.58, "white", "amber")]);
  hands(p, { left: "fist", right: "fist" });
  wideTrousers(p, "sand", { full: 0.036, end: 1.82, gather: true, cuff: "deep" });
  belly(p, [[1.045, 0.008], [1.045, 0.02], [0.985, 0.022], [0.985, 0.01]], "deep", { bottom: false });
  legs(p, [[1.8, 0.004, "skin"], [1.98, 0.004, "skin"]]);
  shoes(p, { upper: "white", sole: "amber", toe: "white", lace: "deep", stripe: "teal", high: 0.12, thick: 0.038, broad: 1.1 });
  return finish(p);
}
