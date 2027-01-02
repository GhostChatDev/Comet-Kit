// The king and the queen.
import { strip, disc } from "./wear.js";
import { slab } from "./kit.js";
import { WOMAN } from "./heroine-body.js";
import { STURDY, colours, manHead, neck, fists, trunkOf, grip, armHold, holdBoth, add } from "./medieval-kit.js";
import { gown, hose, shirt, belt, boots, cape, bells, mantle, robeBones } from "./medieval-wear.js";
import { flowing, beard, womanCap, fringe, bun } from "./medieval-hair.js";
import { crown } from "./medieval-hats.js";
import { sceptre, ball } from "./medieval-goods.js";
import { womanBase, sleeve, shoes, front, bodice, face } from "./medieval-woman.js";

export function king() {
  const F = STURDY, { joints: J, spine: Y, head: H } = F, out = [], put = (...l) => out.push(...l.flat()), T = trunkOf(1.1, 1.14, 0.12), hold = holdBoth(armHold("r", { bend: 74, out: 9 }));
  put(manHead(H, { frown: 1.3, brow: 1.4 }), neck(1.05), flowing(H), beard(H, { long: 0.62 }), crown(H, { colour: "gold", gem: "red", tall: 0.2, y: 0.92, wide: 0.37, deep: 0.47, z: -0.08 }));
  put(shirt(Y, T, "red"), bells(F, "red", "gold"), fists(J, 1.16));
  put(hose(F, "dark"), gown(F, [[1.03, 0.175, 0.14, -0.002], [0.93, 0.21, 0.162, -0.008, 0.03], [0.62, 0.245, 0.19, -0.008, 0.05], [0.3, 0.28, 0.222, -0.008, 0.06], [0.1, 0.3, 0.24, -0.008, 0.065]], "red", { hem: "gold" }));
  const move = robeBones(F);
  put(strip([[0, 1.0, 0.165, 0.045], [0, 0.82, 0.2, 0.05], [0, 0.55, 0.224, 0.058], [0, 0.3, 0.25, 0.065], [0, 0.13, 0.266, 0.068]], "gold", move, { thick: 0.014 }));
  put(belt(Y, T, "dark", "gold", { y: 0.975, off: 0.032, size: 1.2 }));
  put(cape(F, { colour: "navy", lining: "white", edge: "white", hem: 0.06, wide: 0.29, spread: 0.19, top: 1.46, back: -0.19, out: -0.24, zig: 0.0 }));
  put(mantle("white", { y: 1.505, wide: 0.318, deep: 0.2, drop: 0.165, z: -0.018 }));
  // Black tips of ermine on the white.
  for (const [i, a] of [-2.6, -1.9, -1.25, -0.62, 0.62, 1.25, 1.9, 2.6, Math.PI].entries()) { const up = i % 2, r = up ? 0.262 : 0.306, p = [Math.sin(a) * r * 1.0, up ? 1.465 : 1.39, Math.cos(a) * r * 0.66 - 0.018 + (up ? 0.0 : 0.004)]; put(disc(add(p, [Math.sin(a) * 0.008, 0, Math.cos(a) * 0.01]), [Math.sin(a) * 0.7, 0.45, Math.cos(a)], [[0.017, -0.012], [0.009, 0.008], [0.002, 0.012]], "dark", "chest", { n: 4 })); }
  // The chain of office.
  for (const s of [1, -1]) for (let i = 0; i < 5; i += 1) { const t = i / 5; put(disc([s * (0.16 - 0.15 * t), 1.385 - 0.13 * t - 0.02 * Math.sin(t * 3), 0.19 + 0.02 * Math.sin(t * 2.6)], [s * 0.2, 0.2, 1], [[0.019, -0.012], [0.02, 0.008], [0.008, 0.014]], "gold", "chest", { n: 5 })); }
  put(disc([0, 1.22, 0.21], [0, 0.1, 1], [[0.042, -0.014], [0.045, 0.012], [0.02, 0.022]], (r) => (r ? "red" : "gold"), "chest", { n: 8 }));
  put(boots(F, { colour: "dark", sole: "dark", top: 1.66, size: 1.14 }));
  put(sceptre(grip(F, hold, "r", 1.16), { metal: "gold", gem: "navy", long: 0.62 }));
  return { name: "King", frame: F, pieces: out, hold, palette: colours({ tone: "fair", hair: [170, 164, 160], red: [160, 40, 48], gold: [222, 172, 66], navy: [44, 56, 108], white: [236, 230, 218] }) };
}
export function queen() {
  const F = WOMAN, { joints: J, spine: Y, head: H } = F, out = [], put = (...l) => out.push(...l.flat()), hold = holdBoth(armHold("l", { bend: 78, swing: 6, out: 9 }));
  put(womanBase(F, { shirt: "plum", sleeve: 6 }), face(H, { wide: 0.96, chin: 1.05, look: 0.1, eye: { open: 0.054, wide: 0.078 } }), womanCap(H), fringe(H, { down: 0.14, width: 0.9 }), bun(H, { y: 0.7, z: -0.62, tie: "gold" }), bun(H, { y: 0.36, z: -0.6 }));
  put(crown(H, { colour: "gold", gem: "teal", points: 7, tall: 0.26, y: 0.98, wide: 0.31, deep: 0.4, z: -0.06 }));
  put(bodice(F, { colour: "plum", trim: "gold", top: 1.262, off: 0.015 }));
  const move = robeBones(F), rows = [[1.035, 0.115, 0.092, -0.004], [0.97, 0.168, 0.13, -0.012], [0.87, 0.212, 0.168, -0.018, 0.035], [0.6, 0.256, 0.208, -0.018, 0.055], [0.32, 0.305, 0.256, -0.035, 0.065], [0.07, 0.34, 0.3, -0.05, 0.07]];
  put(hose(F, "white"), gown(F, rows, "plum", { hem: "gold" }));
  put(strip([[0, 1.03, 0.11, 0.032], [0, 0.9, 0.166, 0.056], [0, 0.62, 0.197, 0.078], [0, 0.32, 0.232, 0.1], [0, 0.12, 0.254, 0.112]], (r) => (r === 3 ? "gold" : "white"), move, { thick: 0.016 }));
  put(gown(F, [[1.055, 0.12, 0.096, -0.004], [1.005, 0.14, 0.11, -0.006], [1.004, 0.13, 0.1, -0.006]], "gold", { bones: move }));
  put(disc([0, 1.025, 0.118], [0, 0, 1], [[0.028, -0.01], [0.03, 0.008], [0.012, 0.018]], (r) => (r ? "teal" : "gold"), "hips", { n: 6 }));
  // Long bell sleeves with a gold mouth, puffed at the shoulder.
  put(sleeve(F, [[0.02, 0.006], [0.2, 0.026], [0.5, 0.016], [0.56, 0.008]], "plum"), sleeve(F, [[0.54, 0.008], [0.58, 0.018], [0.66, 0.008]], "gold"), sleeve(F, [[0.66, 0.006], [1.06, 0.008], [1.4, 0.032], [1.7, 0.07], [1.84, 0.086], [1.83, 0.07], [1.62, 0.01]], "plum"), sleeve(F, [[1.72, 0.074], [1.84, 0.09], [1.842, 0.078], [1.73, 0.064]], "gold"));
  // A collar that stands behind the neck.
  const fan = [-1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05].map((a) => a + Math.PI), ring = (r, y, z, zig) => fan.map((a, i) => [Math.sin(a) * r, y + (zig && i % 2 === 0 ? zig : 0), z + Math.cos(a) * r * 0.55]);
  const sheets = [ring(0.1, 1.37, -0.015, 0), ring(0.158, 1.47, -0.02, 0), ring(0.205, 1.55, -0.025, 0.045)];
  put(slab(sheets, sheets.map((row) => row.map(([x, y, z]) => [x * 0.94, y, z + 0.012])), "chest", { colour: (r) => (r ? "gold" : "plum"), lining: "white" }));
  put(disc(front(0, 1.33, 0.016), [0, 0.35, 1], [[0.024, -0.008], [0.027, 0.006], [0.012, 0.018]], (r) => (r ? "teal" : "gold"), "chest", { n: 6 }));
  put(cape(F, { colour: "teal", lining: "gold", edge: "gold", hem: 0.05, wide: 0.165, spread: 0.24, top: 1.37, back: -0.11, out: -0.31, zig: 0.0 }));
  put(shoes(F, "gold", "dark"));
  const orb = grip(F, hold, "l", 0.9);
  put([ball(add(orb.at, [0, 0.075, 0.015]), 0.062, "gold", "hand_l", 10), ball(add(orb.at, [0, 0.162, 0.015]), 0.024, "teal", "hand_l", 6)].map((p) => ({ ...p, points: p.points.map(orb.back) })));
  return { name: "Queen", frame: F, pieces: out, hold, palette: colours({ tone: "deep", hair: [38, 28, 30], lip: [128, 52, 54], plum: [112, 44, 92], gold: [222, 172, 66], white: [236, 228, 212], teal: [38, 118, 120] }) };
}
