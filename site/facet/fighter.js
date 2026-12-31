// The fighter: bare chest, wide white trousers, an indigo sash with gold, wraps on arms and shins, bare feet.
import { body, TORSO, trunk } from "./hero-body.js";
import { head, lock } from "./hero-head.js";
import { skin } from "./kit.js";
import { MAN } from "./hero.js";
import { sleeves, band, strip, hangs, block } from "./wear.js";

const SKIN = [214, 138, 88], DEEP = [178, 102, 68], DARK = [44, 38, 48], HAIR = [88, 56, 52], WHITE = [238, 233, 226];
// Ten colours; several names share one.
export const palette = {
  skin: SKIN, skinDeep: DEEP, socket: DEEP, earIn: DEEP, lipUp: DEEP, lipLow: DEEP, eyeWhite: WHITE, light: WHITE, cloth: WHITE, iris: [112, 74, 40], pupil: DARK, lash: DARK, dark: DARK, brow: HAIR,
  hair: HAIR, hairDeep: HAIR, sash: [70, 58, 134], gold: [222, 164, 62], wood: [128, 78, 46],
};

export function fighter() {
  const F = MAN, { joints: J, spine: Y } = F, H = F.head, out = [];
  // Stripes painted on the arm: the wraps themselves lie on top as cloth.
  out.push(...body(J, Y, { lean: true, torso: (r) => (r > 8 ? null : "skin"), leg: (r) => (r < 7 ? null : "skin") }));
  const neck = [[1.47, 0.072, 0.064, -0.03], [1.53, 0.062, 0.058, -0.02], [1.6, 0.06, 0.062, -0.008]].map(([y, w, d, z]) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * Math.PI; return [Math.sin(a) * w, y + Math.cos(a) * -0.012, z + Math.cos(a) * d]; }));
  out.push(skin(neck, (_, r) => (r === 0 ? [["chest", 0.5], ["neck", 0.5]] : r === 1 ? [["neck", 1]] : [["neck", 0.4], ["head", 0.6]]), { flip: true }));
  out.push(...head(H, { kind: "man", frown: 1 }), ...hair(H));
  // Trousers that balloon over the knee and are gathered under it.
  const wide = [0.02, 0.03, 0.035, 0.03, 0.025, 0.012, 0.004, 0.012];
  out.push(...sleeves(J, "leg", [[-0.1, 0.012], [0.1, wide], [0.42, wide.map((v) => v * 1.75 + 0.012)], [0.8, wide.map((v, i) => v * 1.9 + 0.05 + (i % 2) * 0.012)], [1.08, wide.map((v, i) => v * 1.5 + 0.06 + ((i + 1) % 2) * 0.01)], [1.26, 0.03], [1.33, 0.012], [1.34, -0.01]], (r) => (r === 5 ? "dark" : "cloth"), { bottom: true }));
  out.push(band([[1.06, 0.012], [1.075, 0.022], [0.985, 0.028], [0.9, 0.03], [0.845, 0.012]], Y, "cloth", { bottom: true }));
  out.push(band([[1.035, 0.026], [1.036, 0.036], [0.985, 0.04], [0.984, 0.026]], Y, "dark"), band([[0.985, 0.03, 0.03], [0.984, 0.046, 0.03], [0.93, 0.05, 0.06], [0.88, 0.044, 0.1], [0.879, 0.03, 0.1]], Y, (r, c) => (r === 2 ? "gold" : "sash")));
  const hang = hangs(Y, J);
  out.push(block([-0.045, 0.985, 0.142], [0.03, 0.034, 0.02], "sash", "hips", { cut: 0.3 }), strip([[-0.05, 0.97, 0.15, 0.03], [-0.058, 0.8, 0.186, 0.034], [-0.055, 0.66, 0.2, 0.038], [-0.054, 0.64, 0.202, 0.039], [-0.053, 0.62, 0.203, 0.039], [-0.0525, 0.6, 0.204, 0.039], [-0.052, 0.54, 0.206, 0.04]], (r) => (r === 2 || r === 4 ? "gold" : "sash"), hang));
  out.push(strip([[-0.07, 0.985, 0.142, 0.03], [-0.14, 0.945, 0.15, 0.036], [-0.2, 0.86, 0.13, 0.034]], "dark", hang, { look: [-0.5, 0, 0.85] }), strip([[-0.07, 0.98, 0.138, 0.022], [-0.15, 0.99, 0.146, 0.03], [-0.205, 0.95, 0.125, 0.026]], "dark", hang, { look: [-0.5, 0, 0.85] }));
  // Wraps.
  const stripes = (names) => (r) => names[Math.min(names.length - 1, r)];
  out.push(...sleeves(J, "arm", [[0.4, 0.001], [0.401, 0.006], [0.46, 0.006], [0.5, 0.0055], [0.56, 0.006], [0.561, 0.001]], stripes(["dark", "dark", "gold", "dark", "dark"])));
  out.push(...sleeves(J, "arm", [[1.42, 0.001], [1.421, 0.007], [1.52, 0.007], [1.58, 0.008], [1.66, 0.007], [1.72, 0.008], [1.8, 0.007], [1.86, 0.008], [1.97, 0.008], [1.99, 0.002]], stripes(["cloth", "cloth", "dark", "cloth", "dark", "cloth", "dark", "cloth", "cloth"])));
  out.push(...sleeves(J, "leg", [[1.3, 0.004], [1.44, 0.006], [1.5, 0.008], [1.55, 0.007], [1.62, 0.008], [1.68, 0.007], [1.86, 0.007], [1.93, 0.008], [1.99, 0.006], [2.0, 0.001]], stripes(["cloth", "dark", "gold", "dark", "gold", "cloth", "dark", "cloth", "cloth"])));
  // A short staff in the sash behind the hip.
  const staff = [[0.16, 0.96, 0.075], [0.3, 0.86, -0.1]], ring = (t, r) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * 2 * Math.PI, p = staff[0].map((v, k) => v + (staff[1][k] - v) * t); return [p[0] + Math.cos(a) * r * 0.8, p[1] + Math.cos(a) * r * 0.6, p[2] + Math.sin(a) * r * 0.9 + Math.cos(a) * r * 0.3]; });
  out.push(skin([-0.1, 0.45, 0.55, 0.7, 0.8, 1.05, 1.12].map((t, i) => ring(t, i === 6 ? 0.012 : 0.016)), "hips", { colour: (r) => (r % 2 ? "gold" : r > 4 || r < 0 ? "wood" : "dark"), top: true, bottom: true }));
  return { name: "Fighter", frame: F, pieces: out, palette };
}

/** Short swept hair in chunks, a beard close to the jaw. */
function hair(H) {
  const list = [], put = (line, how) => list.push(lock(H, line, how));
  // The cap under the chunks, from the hairline back to the neck.
  const cap = [[[0, 0.79, 0.4], [0.09, 0.8, 0.39], [0.19, 0.78, 0.34], [0.275, 0.72, 0.22], [0.332, 0.6, 0.075], [0.345, 0.5, -0.11], [0.2, 0.36, -0.45], [0, 0.34, -0.5]], [[0, 0.93, 0.34], [0.09, 0.935, 0.33], [0.19, 0.91, 0.28], [0.285, 0.86, 0.16], [0.34, 0.77, 0.03], [0.355, 0.72, -0.15], [0.235, 0.62, -0.5], [0, 0.6, -0.55]], [[0, 1.05, 0.12], [0.08, 1.045, 0.12], [0.16, 1.02, 0.09], [0.22, 0.98, 0.03], [0.25, 0.95, -0.05], [0.24, 0.92, -0.19], [0.16, 0.9, -0.4], [0, 0.9, -0.45]], [[0, 1.075, -0.06], [0.03, 1.075, -0.07], [0.06, 1.07, -0.09], [0.08, 1.06, -0.11], [0.08, 1.055, -0.14], [0.07, 1.05, -0.17], [0.04, 1.045, -0.2], [0, 1.045, -0.21]]];
  const rows = cap.map((half) => [...half, ...half.slice(1, 7).reverse().map(([x, y, z]) => [-x, y, z])]), piece = skin(rows, "head", { colour: "hair", flip: true, bottom: true });
  list.push({ ...piece, points: piece.points.map(([x, y, z]) => [H.at[0] + x * H.high, H.at[1] + y * H.high, H.at[2] + z * H.high]) });
  // Big chunks that lie over one another, brushed up and to one side.
  for (const [x, lift, w, to] of [[-0.25, -0.03, 0.1, -0.06], [-0.13, 0.05, 0.11, 0.0], [0.0, 0.08, 0.115, 0.05], [0.13, 0.05, 0.11, 0.09], [0.235, -0.03, 0.095, 0.09]]) put([[x * 0.8, 0.98, 0.02, w, 0.06], [x, 1.04 + lift, 0.2, w * 1.15, 0.09], [x + to * 0.6, 0.985 + lift, 0.4, w, 0.085], [x + to, 0.86 + lift, 0.47, w * 0.3, 0.03]]);
  for (const [x, z, h, w] of [[-0.18, -0.02, 1.08, 0.1], [0.0, -0.05, 1.12, 0.11], [0.18, -0.02, 1.08, 0.1], [-0.1, -0.24, 1.04, 0.11], [0.1, -0.24, 1.04, 0.11]]) put([[x * 0.8, 0.93, z + 0.16, w, 0.05], [x, h, z, w * 1.1, 0.08], [x * 1.25, h - 0.03, z - 0.17, w * 0.8, 0.06], [x * 1.35, h - 0.02, z - 0.27, w * 0.2, 0.02]]);
  for (const s of [1, -1]) for (const [z, y, w] of [[0.1, 0.92, 0.1], [-0.08, 0.92, 0.11], [-0.27, 0.88, 0.11]]) put([[s * 0.21, 1.02, z + 0.02, w, 0.05], [s * 0.35, y, z, w * 1.05, 0.075], [s * 0.385, y - 0.16, z - 0.03, w * 0.8, 0.05], [s * 0.36, y - 0.3, z - 0.05, w * 0.22, 0.02]], { side: [0, 0, 1] });
  for (const x of [-0.16, 0, 0.16]) put([[x * 0.9, 1.02, -0.26, 0.1, 0.05], [x * 1.2, 0.9, -0.5, 0.11, 0.075], [x * 1.25, 0.68, -0.575, 0.09, 0.05], [x * 1.1, 0.48, -0.53, 0.025, 0.02]]);
  // Beard: one shell along the jaw, a moustache.
  const beard = [[[0.0, 0.1, 0.42], [0.09, 0.1, 0.395], [0.17, 0.14, 0.31], [0.262, 0.23, 0.15], [0.318, 0.36, 0.02], [0.33, 0.5, 0.035]], [[0, -0.035, 0.44], [0.095, -0.03, 0.4], [0.185, 0.03, 0.27], [0.258, 0.11, 0.11], [0.29, 0.22, -0.04], [0.332, 0.5, -0.02]], [[0, -0.045, 0.3], [0.08, -0.04, 0.27], [0.15, 0.0, 0.17], [0.2, 0.06, 0.05], [0.25, 0.18, -0.06], [0.32, 0.46, -0.03]]];
  for (const s of [1, -1]) { const b = skin(beard.map((r) => r.map(([x, y, z]) => [s * x, y, z])), "head", { closed: false, colour: "hairDeep", flip: s > 0 }); list.push({ ...b, points: b.points.map(([x, y, z]) => [H.at[0] + x * H.high, H.at[1] + y * H.high, H.at[2] + z * H.high]) }); put([[s * 0.004, 0.275, 0.43, 0.028, 0.02], [s * 0.07, 0.262, 0.4, 0.026, 0.02], [s * 0.13, 0.2, 0.35, 0.022, 0.014], [s * 0.15, 0.13, 0.33, 0.012, 0.01]], { side: [0, 1, 0], colour: "hairDeep" }); }
  return list;
}
