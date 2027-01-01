// What a person of a recipe wears on the head, on the back and holds in the hands. c.first and c.second are names in the palette.
import { add, unit } from "./kit.js";
import { tube, turnedShape } from "./modern-wear.js";
import { inHand } from "./modern-base.js";
import { ballCap, hardHat, strawHat, toque, bikeHelmet, peakedCap } from "./modern-hats.js";
import { hammer, fork, wrench, toolbox, torch, pan } from "./modern-tools.js";
import { caseBag, cup, phone, books, apple, backpack, boxBag } from "./modern-bags.js";
import { fireAxe } from "./modern-things.js";
import { sword, staff, spear, heater, longbow, quiver } from "./medieval-arms.js";
import { pointed, crown } from "./medieval-hats.js";
import { satchel } from "./medieval-goods.js";
import { onTrunk } from "./wear.js";

export function beanie(p, colour, edge) {
  const H = p.H, ring = ([w, y, d, z = -0.07]) => [w * H.high, y * H.high, d * H.high, z * H.high];
  p.put(turnedShape(H.at, [[0.41, 0.84, 0.555], [0.4, 1.02, 0.52], [0.31, 1.17, 0.4], [0.13, 1.24, 0.18]].map(ring), colour, "head", { n: 12 }));
  p.put(turnedShape(H.at, [[0.39, 0.7, 0.53], [0.432, 0.72, 0.58], [0.437, 0.86, 0.585], [0.4, 0.875, 0.54]].map(ring), edge, "head", { n: 12 }), turnedShape(H.at, [[0.05, 1.2, 0.05], [0.12, 1.28, 0.12], [0.11, 1.37, 0.11], [0.04, 1.42, 0.04]].map(ring), edge, "head", { n: 8 }));
}
export const HATS = {
  cap: (p, c) => ballCap(p, c.first, { bill: c.second }), "backwards cap": (p, c) => ballCap(p, c.first, { bill: c.second, backwards: true }), beanie: (p, c) => beanie(p, c.first, c.second),
  "hard hat": (p, c) => hardHat(p, c.first, c.second), "straw hat": (p, c) => strawHat(p, c.first, c.second), "chef hat": (p, c) => toque(p, c.first), helmet: (p, c) => bikeHelmet(p, c.first, c.second, "dark"),
  "uniform cap": (p, c) => peakedCap(p, { cloth: c.first, band: "dark", peakColour: "dark", badge: c.second }),
  "wizard hat": (p, c) => p.put(pointed(p.H, { colour: c.first, band: c.second, buckle: c.second })), crown: (p, c) => p.put(crown(p.H, { colour: c.first, gem: c.second })),
};
export const BAGS = {
  backpack: (p, c) => backpack(p, { cloth: c.first, pocketColour: c.second }), "box bag": (p, c) => boxBag(p, { cloth: c.first, stripe: c.second }),
  quiver: (p, c) => p.put(quiver({ body: c.first, band: "dark", shaft: c.first, feather: c.second }).map((q) => (p.woman ? { ...q, points: q.points.map(([x, y, z]) => [x * 0.9, p.h(y), z + 0.03]) } : q))),
  satchel: (p, c) => { const at = onTrunk(2.9, p.h(0.9), 0.075, p.table); p.put(satchel(at, { leather: c.first, flap: c.first, stud: c.second, angle: 1.35 })); p.strap = c.first; },
};

/** Draws a thing of the medieval table in this hand: those ask for the grip, and bring it home themselves. */
const old = (p, side, make) => inHand(p, side, (g) => make({ at: g, bone: `hand_${side}`, back: (v) => v }));
// Our own toys.
function balloon(p, side, c) {
  inHand(p, side, (g) => {
    const s = side === "l" ? 1 : -1, bone = `hand_${side}`, top = add(g, [s * 0.14, 0.64, -0.04]);
    return [tube([add(g, [0, -0.1, 0.02]), g, add(g, [s * 0.05, 0.24, 0]), add(g, [s * 0.12, 0.46, -0.03]), top], 0.0042, "white", bone, { n: 3 }),
      turnedShape(top, [[0.03, -0.012], [0.012, 0.014], [0.09, 0.07], [0.165, 0.17], [0.19, 0.28], [0.165, 0.38], [0.095, 0.45], [0.02, 0.475]], c.first, bone, { n: 10 })];
  });
}
function ball(p, side, c) {
  inHand(p, side, (g) => {
    const s = side === "l" ? 1 : -1, r = 0.125, at = add(g, [s * 0.045, -0.145, 0.02]), rows = [0.12, 0.45, 0.8, 1.15, 1.5, 1.85, 2.2, 2.6, 3.02].map((a) => [Math.sin(a) * r, -Math.cos(a) * r]);
    return [turnedShape(at, rows, (row, i) => (row === 3 || row === 4 ? c.second : i % 4 < 2 ? c.first : "white"), `hand_${side}`, { n: 12 })];
  });
}
const alias = (p, names, make) => { const from = p.out.length; make(); for (let i = from; i < p.out.length; i += 1) p.out[i] = { ...p.out[i], faces: p.out[i].faces.map((f) => ({ ...f, c: names[f.c] || f.c })) }; };
const blade = (long, wide) => (p, side, c) => old(p, side, (g) => { const s = side === "l" ? 1 : -1; return sword(g, { way: unit([s * 0.22, 0.62, 0.75]), flat: unit([0, 0.77, -0.64]), long, wide, cross: wide * 2.5, blade: c.second, metal: c.first, hilt: "dark" }); });

/** hold: how the arm is bent for it. */
export const THINGS = {
  sword: { swings: true, drop: 48, hold: { forward: 6, bend: 42, out: 10 }, make: blade(0.74, 0.042) }, dagger: { swings: true, drop: 30, hold: { forward: 6, bend: 52, out: 8 }, make: blade(0.3, 0.03) },
  axe: { swings: true, drop: 62, hold: { forward: 4, bend: 66, out: 12 }, make: (p, side, c) => alias(p, { wood: c.first, red: c.second, silver: "white" }, () => { fireAxe(p, side); const bone = `hand_${side}`; if (side === "l") for (const q of p.out) if (q.held?.bone === bone) q.bones = q.bones.map(() => [[bone, 1]]); }) },
  hammer: { swings: true, drop: 22, hold: { out: 10, bend: 24 }, make: (p, side, c) => hammer(p, side, { haft: c.first, head: c.second }) },
  spear: { swings: true, pushes: true, drop: 72, hold: { forward: 10, bend: 62, out: 14 }, make: (p, side, c) => old(p, side, (g) => spear(g, { wood: c.first, metal: c.second, tie: "dark", high: p.woman ? 1.9 : 2.02 })) },
  staff: { swings: true, pushes: true, drop: 72, hold: { forward: 10, bend: 62, out: 14 }, make: (p, side, c) => old(p, side, (g) => staff(g, { wood: c.first, crystal: c.second, band: "dark" })) },
  bow: { hold: { forward: 8, bend: 40, out: 16 }, make: (p, side, c) => old(p, side, (g) => longbow(g, { wood: c.first, grip: "dark", cord: "white", tip: c.second })) },
  shield: { hold: { bend: 16, out: 10 }, make: (p, side, c) => p.put(heater(p.F, { field: c.first, rim: c.second, device: c.second, back: "dark", size: p.woman ? 0.86 : 1 })) },
  wrench: { swings: true, drop: 45, hold: { bend: 40, out: 8 }, make: (p, side, c) => wrench(p, side, { metal: c.second, grip: c.first }) }, fork: { swings: true, pushes: true, drop: 72, hold: { forward: 8, bend: 58, out: 14 }, make: (p, side, c) => fork(p, side, { haft: c.first, iron: c.second }) },
  torch: { swings: true, hold: { forward: 8, bend: 62, out: 6 }, make: (p, side, c) => torch(p, side, { body: c.first, metal: c.first, light: c.second }) }, pan: { swings: true, hold: { forward: 2, bend: 74, out: 8 }, make: (p, side, c) => alias(p, { yolk: c.second }, () => pan(p, side, { iron: "dark", wood: c.first })) },
  cup: { hold: { forward: 4, bend: 82, out: 6 }, make: (p, side, c) => cup(p, side, { band: c.first }) }, bottle: { hold: { forward: 2, bend: 48, out: 8 }, make: (p, side, c) => cup(p, side, { bottle: true, band: c.first, lid: c.second }) },
  phone: { hold: { forward: 8, bend: 76, turnIn: 24, out: 6 }, make: (p, side, c) => phone(p, side, { shell: c.first, screen: "white" }) },
  books: { hold: { forward: 4, bend: 86, turnIn: 14, out: 8 }, make: (p, side, c) => books(p, [c.first, c.second, c.first]) }, apple: { open: true, hold: { forward: 6, bend: 70, turnIn: 6, out: 8 }, make: (p, side, c) => apple(p, side, { red: c.first, leaf: c.second }) },
  case: { hold: { out: 14, bend: 8 }, make: (p, side, c) => caseBag(p, side, { colour: c.first, lock: c.second }) }, toolbox: { hold: { out: 14, bend: 8 }, make: (p, side, c) => toolbox(p, side, { paint: c.first, metal: c.second }) },
  balloon: { hold: { forward: 10, bend: 88, out: 12 }, make: balloon }, ball: { hold: { out: 20, bend: 12 }, make: ball },
};
