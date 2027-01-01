// The old master, the boss with her fan, the staff fighter and the swordswoman: the people of the school and the big house.
import { unit } from "./kit.js";
import { lock, placer } from "./hero-head.js";
import { onTrunk, disc } from "./wear.js";
import { begin, finish, face, shell, patch, skirt, arms, hands, holdArm, inHand } from "./modern-base.js";
import { legs, shoes, belly, tube, turnedShape } from "./modern-wear.js";
import { neckband, front } from "./modern-tops.js";
import { cap, lump, beard, bun, ponytail } from "./modern-hair.js";
import { hood } from "./medieval-hats.js";
import { sword } from "./medieval-arms.js";
import { frogs, sash, crossed, wrapped, wideTrousers, fan, longStaff, gownMove, carry, finishArmed } from "./martial-kit.js";

export function master() {
  const p = begin({ name: "Old master", tone: [[226, 172, 132], [178, 124, 96]], hair: [214, 212, 208], wide: 1.0, tall: 0.97,
    colours: { slate: [82, 104, 112], deep: [52, 68, 78], gold: [206, 156, 72], wood: [122, 70, 44] } });
  face(p, { brow: 1.7, frown: 0.2 }); cap(p); lump(p, [0, 1.12, -0.3], [0.17, 0.16, 0.17]); beard(p, "full");
  const to = placer(p.H); p.put(tube([to([-0.24, 1.14, -0.3]), to([0.24, 1.12, -0.3])], 0.005, "wood", "head", { n: 5 }));
  // The beard falls to the chest in three locks.
  for (const [x, low, w] of [[0, -0.62, 0.11], [0.1, -0.44, 0.08], [-0.1, -0.44, 0.08]]) p.put(lock(p.H, [[x * 0.8, 0.02, 0.4, w * 0.9, 0.06], [x, -0.18, 0.46, w, 0.07], [x * 0.9, low + 0.18, 0.5, w * 0.7, 0.05], [x * 0.5, low, 0.5, 0.01, 0.01]]));
  // A long gown with knotted buttons down his right side, white cuffs turned back.
  shell(p, { off: 0.02, colour: "slate" }); neckband(p, "deep", { high: 0.034, wide: 1.06 });
  skirt(p, [[1.06, 0.02], [0.93, 0.038], [0.8, 0.056, 0.3], [0.7, 0.06, 0.34], [0.5, 0.052, 0.42], [0.4, 0.052, 0.46], [0.365, 0.052, 0.46]], (r) => (r === 5 ? "deep" : "slate"), { lining: "deep", move: gownMove(p) });
  patch(p, [[1.5, -0.3, 0.1], [1.45, -1.1, -0.6], [1.36, -2.0, -1.6], [1.2, -2.1, -1.8], [1.04, -2.1, -1.8]], "deep", { off: 0.026, thick: 0.007, steps: 1 });
  frogs(p, [1.47], "gold", { off: 0.034, u: -0.55, wide: 0.35 }); frogs(p, [1.3, 1.2, 1.1], "gold", { off: 0.034, u: -1.95, wide: 0.35 });
  // Wooden beads.
  for (let i = 0; i < 15; i += 1) { const u = -2.6 + (5.2 * i) / 14, at = onTrunk(u, p.h(1.5 - 0.235 * (1 - (u / 2.6) ** 2)), 0.036, p.table); p.put(turnedShape(at, [[0.005, -0.011], [0.0125, 0], [0.005, 0.011]], i === 7 ? "gold" : "wood", "chest", { n: 5 })); }
  arms(p, [[-0.34, -0.004, "slate"], [0.08, 0.018, "slate"], [0.7, 0.026, "slate"], [1.1, 0.034, "slate"], [1.6, 0.05, "slate"], [1.62, 0.056, "white"], [1.84, 0.062, "white"], [1.845, 0.03, "deep"], [1.85, 0.002, "skin"], [1.97, 0, "skin"]]);
  hands(p, { left: "open", right: "open" });
  wideTrousers(p, "deep", { full: 0.014, end: 1.78, top: 0.1 }); legs(p, [[1.76, 0.006, "white"], [1.98, 0.008, "white"]]);
  shoes(p, { upper: "dark", sole: "white", toe: "dark", high: 0.085, thick: 0.026 });
  return finish(p);
}

export function boss() {
  const p = begin({ name: "The boss", woman: true, tone: [[240, 196, 164], [200, 146, 120]], hair: [36, 26, 32], lip: [168, 36, 44], wide: 1.03, tall: 1.05,
    colours: { wine: [124, 30, 46], night: [46, 42, 58], gold: [216, 166, 72] } });
  holdArm(p, "r", { forward: 14, bend: 96, turnIn: 20, out: 8 });
  face(p, { look: 0.7 }); bun(p, { size: 1.12, y: 0.96, z: -0.52 });
  const to = placer(p.H); for (const [a, b] of [[[-0.38, 1.16, -0.44], [0.34, 0.9, -0.62]], [[0.38, 1.16, -0.44], [-0.34, 0.9, -0.62]]]) p.put(tube([to(a), to(b)], 0.0045, "gold", "head", { n: 4 }), turnedShape(to(a), [[0.004, -0.012], [0.012, 0], [0.004, 0.012]], "wine", "head", { n: 6 }));
  // A long wine dress with a standing collar, a side closing in gold; over it a night coat with gold edges.
  shell(p, { off: 0.008, colour: "wine" }); neckband(p, "wine", { high: 0.04, wide: 1.02 });
  patch(p, [[1.5, -0.3, 0], [1.45, -1.0, -0.6], [1.37, -1.5, -1.15]], "gold", { off: 0.014, thick: 0.005, steps: 1 }); frogs(p, [1.47], "gold", { off: 0.02, u: -0.4, wide: 0.3 });
  skirt(p, [[1.05, 0.01], [0.93, 0.016], [0.76, 0.034, 0.16], [0.4, 0.05, 0.26], [0.37, 0.05, 0.26]], (r) => (r === 3 ? "gold" : "wine"), { lining: "night", move: gownMove(p) });
  belly(p, [[1.06, 0.01], [1.06, 0.02], [1.0, 0.022], [1.0, 0.012]], "gold", { bottom: false });
  const rows = [[1.53, 1.8], [1.47, 1.75], [1.38, 1.6], [1.27, 1.5], [1.15, 1.5], [1.03, 1.6]];
  front(p, rows, "night", { off: 0.03, lapel: "gold", wide: [0.3, 0.3, 0.26, 0.24, 0.24, 0.24] });
  skirt(p, [[1.04, 0.03], [0.93, 0.044], [0.72, 0.07, 0.4], [0.34, 0.08, 0.55], [0.305, 0.08, 0.55]], (r) => (r === 3 ? "gold" : "night"), { open: true, lining: (r) => (r === 3 ? "gold" : "wine"), move: gownMove(p) });
  arms(p, [[0.02, 0.016, "night"], [0.3, 0.024, "night"], [0.96, 0.026, "night"], [1.5, 0.04, "night"], [1.72, 0.05, "gold"], [1.78, 0.052, "gold"], [1.785, 0.002, "skin"], [1.97, 0, "skin"]]);
  hands(p, { left: "open", right: "fist" });
  legs(p, [[-0.04, -0.014, "night"], [0.5, -0.014, "night"], [1.02, -0.008, "night"], [1.3, 0, "night"], [2.04, 0.001, "night"]]);
  shoes(p, { upper: "wine", sole: "gold", toe: "wine", high: 0.075, thick: 0.024, heel: 0.036 });
  fan(p, "r", { leaf: "wine", rib: "night", edge: "gold" });
  return finish(p);
}

export function staffer() {
  const p = begin({ name: "Staff fighter", tone: [[178, 120, 84], [134, 86, 62]], hair: [44, 34, 34], wide: 1.05, tall: 1.03,
    colours: { moss: [86, 98, 74], shade: [56, 64, 54], clay: [188, 92, 52], wood: [142, 92, 56], iron: [128, 132, 142] } });
  carry(p, "staff");
  face(p, { brow: 1.2, frown: 0.9 }); p.put(hood(p.H, { colour: "moss", edge: "clay", lining: "shade", wide: 1.03 }));
  // A scarf over mouth and nose.
  const h = p.H.high; p.put(turnedShape(p.H.at, [[0.27, -0.13, 0.36, -0.02], [0.33, 0.04, 0.46, -0.01], [0.352, 0.24, 0.5, 0.0], [0.345, 0.37, 0.505, 0.0], [0.33, 0.37, 0.46, -0.01]].map((r) => r.map((v) => v * h)), "clay", "head", { n: 12, top: false, bottom: false }));
  // A sleeveless hooded top, crossed in front, a wide sash.
  shell(p, { off: 0.004, colour: "shade" }); crossed(p, "moss", "shade");
  skirt(p, [[1.04, 0.018], [0.93, 0.038], [0.8, 0.056, 0.34], [0.68, 0.06, 0.44], [0.655, 0.06, 0.44]], (r) => (r === 3 ? "shade" : "moss"), { lining: "shade", open: true, move: gownMove(p) });
  sash(p, "clay", "white", { off: 0.04, u: -0.8, long: 0.4 });
  arms(p, [[0.02, 0.016, "moss"], [0.2, 0.024, "shade"], [0.28, 0.024, "shade"], [0.285, 0, "skin"], [0.6, 0, "skin"], [1.02, 0, "skin"], ...wrapped(1.28, "shade", "clay").slice(0, 6), [1.72, 0.006, "clay"], [1.755, 0.008, "shade"], [1.95, 0.007, "shade"], [1.97, 0.001, "shade"]]);
  hands(p, { left: "fist", right: "fist" });
  wideTrousers(p, "shade", { full: 0.034, top: 0.2, end: 1.5, gather: true, cuff: "clay" });
  legs(p, [[1.48, 0.008, "white"], [1.6, 0.01, "iron"], [1.64, 0.01, "white"], [1.78, 0.01, "iron"], [1.82, 0.01, "white"], [1.98, 0.01, "white"]]);
  shoes(p, { upper: "dark", sole: "shade", toe: "dark", high: 0.1, thick: 0.028 });
  longStaff(p, "r", { wood: "wood", wrap: "clay", metal: "iron" });
  return finishArmed(p, "staff");
}

export function swordswoman() {
  const p = begin({ name: "Swordswoman", woman: true, tone: [[224, 166, 124], [178, 118, 90]], hair: [58, 38, 40], lip: [166, 76, 68], wide: 1.03, tall: 1.03,
    colours: { bone: [214, 204, 184], blue: [62, 84, 124], night: [42, 52, 78], red: [176, 52, 48], silver: [186, 194, 206] } });
  carry(p, "sword");
  face(p, { look: 0.6 }); ponytail(p, { tie: "red", end: -0.75 });
  // Two ribbons from the tie.
  for (const s of [1, -1]) p.put(lock(p.H, [[s * 0.04, 0.9, -0.62, 0.03, 0.012], [s * 0.2, 0.7, -0.84, 0.045, 0.012], [s * 0.26, 0.3, -0.9, 0.045, 0.012], [s * 0.2, -0.1, -0.84, 0.02, 0.01]], { colour: "red" }));
  shell(p, { off: 0.004, colour: "night" }); crossed(p, "bone", "blue");
  // A split over-skirt, wide trousers gathered under the knee, a red sash.
  skirt(p, [[1.04, 0.016], [0.93, 0.036], [0.76, 0.06, 0.5], [0.46, 0.064, 0.62], [0.43, 0.064, 0.62]], (r, k) => (r === 3 ? "red" : k % 2 ? "night" : "blue"), { open: true, lining: "night", move: gownMove(p) });
  sash(p, "red", "bone", { off: 0.036, u: 0.8, long: 0.42 });
  const jade = onTrunk(-1.2, p.h(0.99), 0.05, p.table); p.put(disc(jade, [jade[0], 0, jade[2]], [[0.026, -0.006], [0.028, 0.006], [0.012, 0.01]], (r) => (r === 1 ? "silver" : "night"), "hips", { n: 8 }));
  arms(p, [[0.02, 0.014, "bone"], [0.3, 0.026, "bone"], [0.96, 0.03, "bone"], [1.24, 0.036, "bone"], [1.28, 0.014, "night"], [1.34, 0.016, "silver"], [1.38, 0.016, "night"], [1.78, 0.012, "silver"], [1.82, 0.012, "night"], [1.93, 0.01, "night"], [1.95, 0, "skin"]]);
  hands(p, { left: "open", right: "fist" });
  wideTrousers(p, "bone", { full: 0.03, top: 0.15, end: 1.42, gather: true, cuff: "bone" });
  legs(p, [[1.38, 0.008, "night"], [1.46, 0.016, "night"], [1.5, 0.018, "silver"], [1.54, 0.016, "night"], [1.98, 0.014, "night"]]);
  shoes(p, { upper: "night", sole: "dark", toe: "night", high: 0.12, thick: 0.03 });
  inHand(p, "r", (g) => sword({ at: g, bone: "hand_r", back: (v) => v }, { way: unit([-0.2, 0.5, 0.84]), flat: unit([0, 0.86, -0.51]), long: 0.78, wide: 0.032, cross: 0.085, blade: "silver", metal: "blue", hilt: "dark" }));
  return finishArmed(p, "sword");
}
