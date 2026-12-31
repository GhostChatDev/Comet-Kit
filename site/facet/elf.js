// The elf ranger: a calm grown woman of the forest. Cream top, red corset, wrapped leather over a grey skirt, teal cloth, tall boots.
import { skin, limb, pair, add, sub, unit, cross } from "./kit.js";
import { strip, block, around } from "./wear.js";
import { bodyW, cuffs, wrap, follows, footW, legShareW, WOMAN, TORSO_W } from "./heroine-body.js";
import { headW } from "./heroine-head.js";
import { trunk } from "./hero-body.js";
import { ranger } from "./elf-hair.js";
import { quiver, bow } from "./elf-props.js";

export const palette = {
  skin: [244, 194, 160], lip: [200, 100, 90], eyeWhite: [250, 246, 240], iris: [58, 132, 132], lash: [46, 30, 36], hair: [178, 134, 119],
  cream: [238, 226, 206], corset: [122, 42, 40], leather: [136, 82, 56], teal: [44, 112, 118], grey: [150, 140, 134], metal: [206, 184, 142],
};

/** props: { quiver: true, bow: "back", "hand" or false }. */
export function elf({ quiver: arrows = true, bow: where = "back" } = {}) {
  const F = WOMAN, { joints: J, spine: Y } = F, out = [], put = (...list) => out.push(...list.flat());
  put(bodyW(F, { torso: (r) => (r > 2 ? null : "skin"), leg: (r) => (r > 4 || r < 1 ? null : "skin"), arm: (r) => (r > 4 ? null : "skin"), palm: "leather", feet: null }));
  put(headW(F.head, { ears: "long" }), ranger(F));

  // The cream top with a soft heart line and a fold along its edge.
  const edge = [1.27, 1.29, 1.3, 1.296, 1.284, 1.284, 1.28, 1.278], down = (list, d) => list.map((v) => v - d);
  put(wrap([[edge, -0.004], [edge, 0.01], [[1.25, 1.246, 1.254, 1.262, 1.245, 1.24, 1.236, 1.236], 0.011], [1.175, 0.008]], F, "cream"));
  put(wrap([[down(edge, 0.004), 0.008], [down(edge, -0.005), 0.018], [down(edge, 0.02), 0.021], [down(edge, 0.024), 0.008]], F, "teal"));
  // The corset: a point up and down in front, laced, with clasps.
  const top = [1.196, 1.206, 1.2, 1.19, 1.184, 1.184, 1.19, 1.196];
  put(wrap([[top, 0.002], [top, 0.02], [down(top, 0.022), 0.02], [down(top, 0.022), 0.014], [1.08, 0.013], [1.02, 0.018], [1.018, 0.004]], F, (r) => (r === 1 ? "leather" : "corset")));
  const front = (x, y, off) => { const ring = around(y, off, TORSO_W), s = Math.abs(x), i = [1, 2].find((k) => s < ring[k][0]) ?? 3, [a, b] = [ring[i - 1], ring[i]]; return [x, y, a[2] + ((b[2] - a[2]) * (s - a[0])) / (b[0] - a[0])]; };
  const rod = (a, b, w, t, colour, bone) => { const y = unit(sub(b, a)), x = unit(cross(y, [0, 0, 1])), z = cross(x, y); return block(add(a, sub(b, a), 0.5), [w, Math.hypot(...sub(b, a)) / 2, t], colour, bone, { x, y, z, cut: 0.25 }); };
  for (const y of [1.155, 1.115, 1.078]) { const s = 0.014; put([1, -1].map((k) => rod(front(-0.026 * k, y - s, 0.021), front(0.026 * k, y + s, 0.021), 0.0045, 0.004, "cream", y > 1.12 ? "chest" : "spine")), [1, -1].map((k) => block(front(0.04 * k, y, 0.021), [0.011, 0.0095, 0.007], "metal", y > 1.12 ? "chest" : "spine", { cut: 0.35 }))); }
  // The strap of the quiver.
  put(strip([[-0.116, 1.36, -0.125], [-0.122, 1.404, -0.05], [-0.112, 1.388], [-0.07, 1.33], [0.0, 1.255], [0.06, 1.18], [0.094, 1.11], [0.1, 1.05]].map(([x, y, z], i) => [...(z ? [x, y, z] : front(x, y, [0, 0, 0.012, 0.012, 0.03, 0.03, 0.026, 0.026][i])), 0.011]), "leather", (p) => trunk(p[1], Y), { look: [0.1, 0.5, 0.8], thick: 0.01 }));
  // The grey skirt in folds; the wrapped leather over it, open in front, with a dark hem.
  const fold = (a, b) => Array.from({ length: 14 }, (_, i) => (i % 2 ? a : b));
  put(wrap([[1.02, 0.008], [0.9, 0.022], [0.745, fold(0.062, 0.044)], [0.746, 0.02], [0.9, 0.006]], F, "grey", { hang: true }));
  const hem = [0.93, 0.945, 0.875, 0.82, 0.785, 0.79, 0.815, 0.85, 0.815, 0.79, 0.785, 0.815, 0.855, 0.9];
  put(wrap([[1.022, 0.016], [0.96, 0.026], [down(hem, -0.028).map((v) => Math.min(v, 0.957)), 0.06], [hem, 0.074], [hem, 0.054], [0.958, 0.014]], F, (r) => (r === 2 ? "corset" : "leather"), { hang: true }));
  // Belt with a buckle, and a second one that hangs low to her left.
  put(wrap([[1.044, 0.014], [1.044, 0.027], [1.008, 0.03], [1.008, 0.014]], F, "leather")); const b = front(0, 1.026, 0.032);
  put(block(b, [0.028, 0.025, 0.008], "metal", "hips", { cut: 0.15 }), block(add(b, [0, 0, 0.004]), [0.016, 0.014, 0.007], "corset", "hips"));
  const low = [0.985, 0.965, 0.945, 0.925, 0.915, 0.925, 0.945, 0.965, 0.98, 0.99, 0.995, 0.995, 0.995, 0.992];
  put(wrap([[low, 0.028], [low, 0.043], [down(low, 0.024), 0.047], [down(low, 0.024), 0.028]], F, "corset", { hang: true }));
  // Teal cloth in front and behind, each with a leaf.
  const cloth = follows(F, { long: 0.3, most: 0.66, split: 0.32, wide: 0.2 });
  const leaf = ([x, y, z], k, s = 1, a = 0) => ({ points: [[0, 1.5, 0], [0.62, 0.3, 0], [0.4, -0.7, 0], [0, -1.25, 0], [-0.4, -0.7, 0], [-0.62, 0.3, 0], [0, 0.1, 0.55], [0, -2, 0.1], [0, -1.2, 0.15]].map(([p, q, d]) => [x + (p * Math.cos(a) - q * Math.sin(a)) * k, y + (q * Math.cos(a) + p * Math.sin(a)) * k, z + d * k * s]), faces: [[0, 6, 1], [1, 6, 2], [2, 6, 3], [3, 6, 4], [4, 6, 5], [5, 6, 0], [3, 7, 8]].map((v) => ({ v: s > 0 ? v : [...v].reverse(), c: "metal" })), bones: Array(9).fill(cloth([x, y, z])), open: true });
  put(strip([[0.012, 1.0, 0.108, 0.042], [0.012, 0.9, 0.13, 0.05], [0.012, 0.74, 0.168, 0.056], [0.012, 0.52, 0.18, 0.058]], "teal", cloth, { point: 0.06, thick: 0.014 }), [[0.012, 0.602, 0, 0.028], [-0.012, 0.574, 1, 0.017], [0.036, 0.574, -1, 0.017]].map(([x, y, a, k]) => leaf([x, y, a ? 0.182 : 0.187], k, 1, a)));
  put(strip([[0, 1.0, -0.105, 0.05], [0, 0.88, -0.17, 0.062], [0, 0.72, -0.182, 0.072], [0, 0.5, -0.182, 0.07]], "teal", cloth, { point: 0.08, thick: 0.014, look: [0, 0, -1] }), [[0, 0.59, 0, 0.032], [-0.028, 0.558, 1, 0.019], [0.028, 0.558, -1, 0.019]].map(([x, y, a, k]) => leaf([x, y, a ? -0.19 : -0.194], k, -1, a)));

  // Sleeves: a teal band, a big puff, a half glove.
  put(cuffs(J, "arm", [[0.36, 0.001], [0.36, 0.011], [0.5, 0.013], [0.5, 0.002]], "teal"));
  const puff = (a, c) => [a, c, a, c, a, c];
  put(cuffs(J, "arm", [[0.49, 0.005], [0.52, 0.016], [0.85, puff(0.036, 0.044)], [1.16, puff(0.076, 0.062)], [1.32, puff(0.05, 0.062)], [1.42, 0.014], [1.43, 0.002]], "cream"));
  put(cuffs(J, "arm", [[1.41, 0.002], [1.42, 0.011], [1.62, 0.009], [1.62, 0.014], [1.74, 0.013], [1.74, 0.008], [2.03, 0.008], [2.04, 0]], (r) => (r === 3 ? "corset" : "leather")));
  // Straps on the thighs.
  const strap = (side, a, z, colour) => put(cuffs(J, "leg", [[a, 0.001], [a, 0.008], [z, 0.008], [z, 0.001]], colour, { side }));
  strap("r", 0.5, 0.56, "grey"); strap("r", 0.62, 0.69, "corset"); strap("l", 0.56, 0.64, "corset");
  put(block([0.09, 0.648, 0.083], [0.021, 0.022, 0.006], "metal", "thigh_l", { cut: 0.15 }), block([0.09, 0.648, 0.087], [0.012, 0.012, 0.005], "corset", "thigh_l"));
  // Boots: a tall shaft, straps, a shoe with a sole; over the top a turned collar of grey fur.
  put(cuffs(J, "leg", [[1.12, 0.004], [1.14, 0.01], [1.32, 0.008], [1.72, 0.007], [1.72, 0.013], [1.83, 0.013], [1.83, 0.007], [1.98, 0.012]], (r) => (r === 4 ? "corset" : "leather")));
  const boot = [[-0.06, 0.1, 0.029, 0.018, 0.024], [-0.028, 0.125, 0.033, 0.018, 0.03], [0.028, 0.12, 0.034, 0.018, 0.026], [0.085, 0.064, 0.039, 0.018, 0.027], [0.138, 0.045, 0.041, 0.018, 0.027], [0.178, 0.03, 0.02, 0.018, 0.014]];
  put(pair(footW(J, boot, "leather")), pair(footW(J, boot.map(([f, , w], i) => [f + [-0.005, 0, 0, 0, 0, 0.006][i], 0.021, w + 0.004, 0, w + 0.004]), "corset")));
  const ring = (t, r) => limb([J.hip, J.knee, J.ankle], [[t, Array(10).fill(r)]], () => [0, -0.008])[0], fur = [ring(1.05, 0.048), ring(1.04, 0.067), ring(1.13, 0.074)], [near, far] = [ring(1.17, 0.069), ring(1.31, 0.072)];
  fur.push(near.map((p, i) => (i % 2 ? p : far[i])), ring(1.12, 0.054));
  put(pair(skin(fur, (p, r) => legShareW([1.05, 1.04, 1.14, 1.2, 1.12][r] + 0.05), { colour: "grey" })));

  if (arrows) put(quiver()); if (where) put(bow(where, J));
  return { name: "Elf ranger", frame: F, pieces: out, palette };
}
