// The robot: a friendly, strong machine of 1.85 m. White shells on graphite joints, orange plates, a visor and a core that glow.
// Every plate follows one bone; balls, a hinge and stacked rings sit on the joints, so a bend never tears a plate.
import { pair, along, add, limb, unit, sub } from "./kit.js";
import { trunk } from "./hero-body.js";
import { block } from "./wear.js";
import { ring, solid, rod, ball, slab, stack, outline, bent } from "./robot-parts.js";

// Eight colours.
export const palette = { shell: [236, 230, 216], shade: [186, 186, 188], graphite: [64, 66, 78], dark: [30, 32, 40], accent: [238, 122, 36], glow: [84, 228, 246], lamp: [28, 146, 190], steel: [142, 150, 166] };

/** Where the joints lie: wider shoulders and longer legs than the drawn man, the same bones. */
export const MACHINE = {
  joints: { shoulder: [0.3, 1.47, -0.01], elbow: [0.46, 1.24, -0.02], wrist: [0.612, 1.017, 0.008], hip: [0.115, 0.95, -0.006], knee: [0.12, 0.5, 0.004], ankle: [0.122, 0.095, -0.02] },
  spine: { hips: 0.95, spine: 1.1, chest: 1.3, neck: 1.54, head: 1.61 }, head: { at: [0, 1.61, 0], high: 0.24 }, foot: { long: 0.34 },
};
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

export function robot() {
  const F = MACHINE, { joints: J, spine: S } = F, out = [], both = (...list) => out.push(...list.flatMap(pair));
  out.push(...head(), ...chest(), ...middle(S));
  both(...leg(J), ...arm(J), ...hand(J));
  return { name: "Robot", frame: F, pieces: out, palette };
}

/** A rounded helmet, a dark band with a glowing visor between a brow and a chin guard, ear discs with antennas, a crest. */
function head() {
  const rows = [[1.626, 0.072, 0.082], [1.658, 0.108, 0.116], [1.7, 0.122, 0.13], [1.796, 0.122, 0.13], [1.842, 0.104, 0.112], [1.864, 0.055, 0.062]], line = outline(0.122, 0.13, -0.005);
  const list = [solid(rows.map(([y, w, d]) => Array.from({ length: 12 }, (_, i) => { const [x, z] = outline(w, d, -0.005)((i / 12) * 2 * Math.PI); return [x, y, z]; })), "head", (r, c) => (r === 2 && (c >= 10 || c <= 1) ? "dark" : "shell"))];
  list.push(bent(line, -50, 50, 6, 1.728, 1.768, 0.007, "head", "glow"), bent(line, -72, 72, 8, 1.78, 1.816, 0.017, "head", "shell"), bent(outline(0.115, 0.123, -0.005), -62, 62, 6, 1.648, 1.708, 0.014, "head", "shade"));
  list.push(solid([[1.85, 0.022, 0.092, 0.006], [1.874, 0.022, 0.076, 0.006], [1.885, 0.013, 0.048, 0.004]].map(([y, w, d, cut]) => slab([0, y, -0.012], X, Z, w, d, cut)), "head", "accent"));
  for (const x of [-0.022, 0, 0.022]) list.push(block([x, 1.678, 0.131], [0.007, 0.017, 0.003], "dark", "head"));
  for (const s of [1, -1]) {
    list.push(rod([s * 0.112, 1.748, -0.01], [s * 0.156, 1.748, -0.01], [[0, 0.05], [0.6, 0.05], [0.62, 0.036], [1, 0.03]], "head", (r, c) => (c < 0 ? "accent" : r === 1 ? "graphite" : r === 2 ? "accent" : "graphite")));
    list.push(rod([s * 0.142, 1.78, -0.02], [s * 0.172, 1.935, -0.055], [[0, 0.009], [1, 0.005]], "head", "steel", 4), ball([s * 0.173, 1.942, -0.056], 0.013, "head", "glow", { n: 4 }));
  }
  list.push(rod([0, 1.5, -0.008], [0, 1.65, -0.006], [[0, 0.052], [1, 0.046]], "neck", "graphite"), rod([0, 1.54, -0.008], [0, 1.592, -0.008], [[0, 0.086], [0.7, 0.078], [1, 0.062]], "chest", "steel"));
  return list;
}

/** A broad block with plates that stand proud of a dark ground, a glowing core, an orange yoke, a pack with vents behind. */
function chest() {
  const list = [stack([[1.265, 0.13, 0.09, 0.03, 0], [1.33, 0.215, 0.135, 0.045, 0.02], [1.45, 0.228, 0.145, 0.05, 0.01], [1.51, 0.19, 0.115, 0.05, 0], [1.55, 0.105, 0.08, 0.03, -0.005]], "chest", (r, c) => (r === 1 && c === 7 ? "graphite" : "shell"))];
  for (const s of [1, -1]) list.push(block([s * 0.113, 1.39, 0.16], [0.056, 0.05, 0.009], "shell", "chest", { cut: 0.18 }));
  list.push(rod([0, 1.39, 0.15], [0, 1.39, 0.178], [[0, 0.046], [0.7, 0.046], [1, 0.032]], "chest", (r, c) => (c < 0 ? "glow" : r ? "lamp" : "steel"), 6));
  const up = unit([0, 0.06, -0.04]), face = unit([0, 0.04, 0.06]), low = unit([0, 0.065, 0.065]), under = unit([0, -0.065, 0.065]);
  list.push(block(add([0, 1.48, 0.135], face, 0.005), [0.128, 0.028, 0.008], "accent", "chest", { y: up, z: face, cut: 0.16 }), block(add([0, 1.2975, 0.1225], under, 0.004), [0.075, 0.032, 0.007], "graphite", "chest", { y: low, z: under, cut: 0.2 }));
  // The pack.
  list.push(solid([[-0.11, 0.13, 0.09, 0.02], [-0.186, 0.13, 0.09, 0.022], [-0.21, 0.104, 0.066, 0.02]].map(([z, w, h, cut]) => slab([0, 1.39, z], X, Y, w, h, cut)), "chest", "graphite"));
  for (const s of [1, -1]) list.push(block([s * 0.048, 1.39, -0.212], [0.032, 0.045, 0.004], "dark", "chest"), block([s * 0.048, 1.39, -0.216], [0.008, 0.032, 0.003], "glow", "chest"), rod([s * 0.08, 1.465, -0.16], [s * 0.083, 1.545, -0.172], [[0, 0.024], [0.8, 0.024], [1, 0.016]], "chest", (r, c) => (c < 0 ? "dark" : "steel"), 6));
  return list;
}

/** The waist of three rings on a dark core, and the hips: a belt over a narrow block with the hip balls beside it. */
function middle(S) {
  const list = [rod([0, 1.07, 0], [0, 1.29, 0], [[0, 0.052], [1, 0.052]], (p) => trunk(p[1], S), "dark")];
  [1.128, 1.178, 1.228].forEach((y, i) => list.push(rod([0, y - 0.019, 0], [0, y + 0.019, 0], [[0, 0.07], [0.22, 0.082 - i * 0.004], [0.78, 0.082 - i * 0.004], [1, 0.07]], () => trunk(y, S), i === 1 ? "steel" : "graphite", 10)));
  list.push(stack([[1.092, 0.09, 0.075, 0.025], [1.072, 0.17, 0.1, 0.04], [0.972, 0.17, 0.1, 0.04], [0.962, 0.055, 0.085, 0.02], [0.865, 0.046, 0.062, 0.02]], "hips", (r) => (r > 1 ? "graphite" : "shell")));
  list.push(block([0, 0.918, 0.074], [0.04, 0.042, 0.01], "accent", "hips", { y: unit([0, 0.12, 0.02]), z: unit([0, -0.02, 0.12]), cut: 0.3 }), block([0, 1.024, 0.104], [0.04, 0.026, 0.008], "accent", "hips", { cut: 0.3 }), block([0, 1.022, -0.104], [0.06, 0.028, 0.008], "graphite", "hips", { z: [0, 0, -1], cut: 0.25 }));
  return list;
}

/** A piston for the thigh, a hinge at the knee, a big shell for the shin, a foot of a heel block and a toe block. */
function leg(J) {
  const up = [J.hip, J.knee], low = [J.knee, J.ankle], A = J.ankle, { p: mid, fore } = along(up, 0.34), cuff = (r, k) => r.map((v) => v + k);
  const calf = [0.086, 0.088, 0.09, 0.096, 0.102, 0.094, 0.088, 0.086], boot = [0.088, 0.09, 0.088, 0.088, 0.09, 0.086, 0.084, 0.088];
  const shin = [[0.13, cuff(calf, -0.035)], [0.15, cuff(calf, -0.008)], [0.45, calf], [0.74, boot], [0.744, cuff(boot, 0.012)], [0.915, cuff(boot, 0.014)], [0.921, cuff(boot, -0.03)]];
  const sole = (rows) => rows.map(([z, w, h, cut]) => slab([A[0], h / 2, A[2] + z], X, Y, w, h / 2, cut));
  return [
    ball(J.hip, 0.064, "thigh_l", "graphite"), rod(...up, [[0.1, 0.05], [0.12, 0.062], [0.64, 0.058], [0.66, 0.046]], "thigh_l", "graphite"), rod(...up, [[0.64, 0.04], [0.93, 0.04]], "thigh_l", "steel"),
    block(add(mid, fore, 0.064), [0.044, 0.1, 0.012], "shell", "thigh_l", { y: unit(sub(J.hip, J.knee)), z: fore, cut: 0.22 }), block(add(mid, X, 0.062), [0.038, 0.09, 0.01], "shell", "thigh_l", { x: Z, y: unit(sub(J.hip, J.knee)), z: X, cut: 0.22 }),
    rod(add(J.knee, X, -0.07), add(J.knee, X, 0.07), [[0, 0.04], [0.1, 0.054], [0.9, 0.054], [1, 0.04]], "shin_l", (r, c) => (c < 0 ? "accent" : "graphite")),
    solid(limb(low, shin), "shin_l", (r) => (r === 4 ? "accent" : "shell")), block(add(J.knee, Z, 0.062), [0.042, 0.05, 0.014], "shell", "shin_l", { cut: 0.3 }),
    block(add(along(low, 0.42).p, Z, -0.1), [0.032, 0.055, 0.007], "graphite", "shin_l", { y: unit(sub(J.knee, A)), z: [0, 0, -1], cut: 0.2 }),
    ball(A, 0.05, "shin_l", "graphite"),
    solid(sole([[-0.075, 0.06, 0.06, 0.018], [-0.05, 0.08, 0.1, 0.026], [0.05, 0.084, 0.1, 0.028], [0.1, 0.086, 0.08, 0.024]]), "foot_l", "shell"),
    solid(sole([[0.108, 0.094, 0.086, 0.026], [0.19, 0.094, 0.07, 0.024], [0.25, 0.076, 0.036, 0.014]]), "foot_l", "accent"),
  ];
}

/** A dome on the shoulder, a tube for the upper arm, a ball at the elbow, a big shell for the forearm with an orange cuff. */
function arm(J) {
  const up = [J.shoulder, J.elbow], low = [J.elbow, J.wrist], d = unit(sub(J.elbow, J.shoulder)), dl = unit(sub(J.wrist, J.elbow)), { p: mid, out, fore } = along(up, 0.52), cuff = (r, k) => r.map((v) => v + k);
  const thin = [0.056, 0.058, 0.062, 0.06, 0.056, 0.054, 0.052, 0.054], wide = [0.07, 0.074, 0.078, 0.074, 0.07, 0.066, 0.064, 0.066];
  const fore8 = [[0.2, cuff(thin, -0.02)], [0.22, thin], [0.66, wide], [0.664, cuff(wide, 0.011)], [0.86, cuff(wide, 0.013)], [0.866, cuff(wide, -0.03)]];
  return [
    ball(J.shoulder, 0.102, "upperarm_l", (r, c) => (r === 2 ? "graphite" : r === 1 && c >= 0 ? "accent" : "shell"), { d, n: 10 }),
    rod(...up, [[0.2, 0.038], [0.22, 0.047], [0.8, 0.045], [0.82, 0.036]], "upperarm_l", "graphite"), block(add(mid, out, 0.05), [0.032, 0.072, 0.01], "shell", "upperarm_l", { x: fore, y: d, z: out, cut: 0.25 }),
    ball(J.elbow, 0.05, "forearm_l", "graphite", { d }), solid(limb(low, fore8), "forearm_l", (r) => (r === 3 ? "accent" : "shell")), rod(...low, [[0.84, 0.038], [1.01, 0.036]], "forearm_l", "graphite"),
    block(add(along(low, 0.43).p, out, 0.066), [0.02, 0.046, 0.006], "dark", "forearm_l", { x: fore, y: dl, z: out }), block(add(along(low, 0.43).p, out, 0.07), [0.008, 0.032, 0.006], "glow", "forearm_l", { x: fore, y: dl, z: out }),
  ];
}

/** A palm, three thick fingers of two pieces and a thumb. The third finger moves with the ring finger's bones. */
function hand(J) {
  const { p: W, d, out, fore } = along([J.elbow, J.wrist], 1), at = (a, s, u = 0) => add(add(add(W, d, a), fore, s), out, u), box = (rows, bone, colour) => solid(rows.map(([a, s, w, t, cut = 0.006]) => slab(at(a, s), fore, out, w, t, cut)), bone, colour);
  const list = [box([[0.0, 0, 0.034, 0.022], [0.022, 0, 0.054, 0.028], [0.078, 0, 0.056, 0.026]], "hand_l", "shell")];
  for (const [name, s, long] of [["index", 0.038, 0.074], ["middle", 0, 0.084], ["ring", -0.038, 0.077]]) {
    const bend = 0.076 + long * 0.52;
    list.push(box([[0.081, s, 0.0165, 0.016], [bend - 0.002, s, 0.0165, 0.0155]], `${name}_l`, "graphite"), box([[bend + 0.002, s, 0.0165, 0.0155], [bend + 0.034, s, 0.016, 0.014], [bend + 0.052, s, 0.011, 0.008, 0.003]], `${name}2_l`, "shell"));
  }
  list.push(rod(at(0.012, 0.046, -0.006), at(0.05, 0.076, -0.012), [[0, 0.019], [1, 0.018]], "thumb_l", "graphite", 4, out), rod(at(0.054, 0.078, -0.012), at(0.1, 0.094, -0.016), [[0, 0.018], [0.7, 0.015], [1, 0.008]], "thumb2_l", "shell", 4, out));
  return list;
}
