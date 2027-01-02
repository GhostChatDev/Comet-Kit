// The woman's head: big calm planes, the face drawn on them. In shares of the head's height, as in hero-head.js.
import { skin, whole } from "./kit.js";
import { placer, ear } from "./hero-head.js";

// Half rings from the middle of the face to the middle of the back. The eye lies in one plane, between columns 1 and 2, rows 3 and 4.
export const FACE_W = [
  [[0, 0.03, 0.2], [0.045, 0.03, 0.19], [0.1, 0.06, 0.1], [0.15, 0.1, 0], [0.165, 0.13, -0.12], [0.1, 0.12, -0.27], [0, 0.11, -0.3]],
  [[0, 0.018, 0.384], [0.075, 0.02, 0.368], [0.172, 0.078, 0.272], [0.22, 0.165, 0.1], [0.25, 0.23, -0.05], [0.165, 0.22, -0.35], [0, 0.21, -0.4]],
  [[0, 0.165, 0.404], [0.06, 0.165, 0.39], [0.2, 0.2, 0.29], [0.266, 0.29, 0.13], [0.288, 0.34, -0.03], [0.2, 0.36, -0.41], [0, 0.36, -0.46]],
  [[0, 0.35, 0.402], [0.05, 0.35, 0.392], [0.262, 0.378, 0.29], [0.3, 0.43, 0.15], [0.308, 0.47, -0.02], [0.215, 0.52, -0.43], [0, 0.52, -0.485]],
  [[0, 0.565, 0.41], [0.05, 0.565, 0.404], [0.264, 0.572, 0.3], [0.302, 0.58, 0.168], [0.312, 0.62, 0], [0.215, 0.7, -0.41], [0, 0.7, -0.465]],
  [[0, 0.77, 0.38], [0.055, 0.77, 0.372], [0.205, 0.765, 0.29], [0.268, 0.76, 0.15], [0.285, 0.78, -0.01], [0.19, 0.85, -0.34], [0, 0.85, -0.38]],
  [[0, 0.95, 0.16], [0.045, 0.95, 0.155], [0.12, 0.945, 0.11], [0.16, 0.94, 0.04], [0.165, 0.945, -0.04], [0.1, 0.96, -0.18], [0, 0.96, -0.2]],
];
/** The depth of the face at a place, so that eyes, brows and lips lie on it. */
export function onFace(x, y) {
  const s = Math.abs(x), z = (row) => { let c = 0; while (c < 4 && row[c + 1][0] < s) c += 1; const [a, b] = [row[c], row[c + 1]], k = (s - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
  let r = 1; while (r < 5 && z(FACE_W[r + 1])[0] < y) r += 1;
  const a = z(FACE_W[r]), b = z(FACE_W[r + 1]); return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]);
}

const EYE = { x: 0.146, y: 0.452, wide: 0.082, open: 0.068, tilt: 0.1 };
/** The head with eyes, brows, nose, lips and ears: a list of pieces. `ears`: "round" or "long". `look`: how the brows sit, 0 calm, 1 stern. */
export function headW(where, { ears = "round", look = 0, eye = {} } = {}) {
  const to = placer(where), list = [], E = { ...EYE, ...eye }, put = (piece) => list.push({ ...piece, points: piece.points.map(to), bones: piece.points.map(() => [["head", 1]]) });
  put(skin(whole(FACE_W), "head", { colour: "skin", top: false, bottom: true, flip: true }));
  // Nose: a small wedge. Lips: two thin wedges with the line between them.
  put({ points: [[0, 0.5, 0.404], [0.036, 0.288, 0.394], [0, 0.312, 0.468], [-0.036, 0.288, 0.394], [0, 0.272, 0.4]], faces: [[0, 2, 1], [0, 3, 2], [1, 2, 4], [4, 2, 3]].map((v) => ({ v, c: "skin" })), bones: [], open: true });
  const lips = (pts, c) => put({ points: pts.map(([x, y, out]) => [x, y, onFace(x, y) + out]), faces: [[0, 1, 2], [0, 2, 3]].map((v) => ({ v, c })), bones: [], open: true });
  lips([[-0.07, 0.178, 0.003], [0, 0.168, 0.014], [0.07, 0.178, 0.003], [0, 0.199, 0.013]], "lip"); lips([[-0.056, 0.172, 0.003], [0, 0.136, 0.012], [0.056, 0.172, 0.003], [0, 0.168, 0.014]], "lip");
  for (const s of [1, -1]) {
    const p = (x, y, out) => { const X = E.x + x * E.wide, h = E.y + y * E.open + x * E.wide * E.tilt; return [s * X, h, onFace(X, h) + out]; };
    const plate = (pts, c, out) => put({ points: pts.map(([x, y]) => p(x, y, out)), faces: [{ v: s > 0 ? pts.map((_, i) => i) : pts.map((_, i) => i).reverse(), c }], bones: [], open: true });
    plate([[-0.96, -0.3], [-0.5, -0.9], [0.5, -0.96], [1, -0.1], [0.6, 0.85], [-0.5, 0.9]], "eyeWhite", 0.003);
    plate([[-0.5, -0.45], [-0.24, -0.92], [0.28, -0.94], [0.56, -0.45], [0.54, 0.8], [-0.48, 0.85]], "iris", 0.006); plate([[-0.22, -0.4], [0.26, -0.4], [0.26, 0.5], [-0.22, 0.5]], "lash", 0.009); plate([[-0.4, 0.12], [-0.06, 0.12], [-0.06, 0.62], [-0.4, 0.62]], "eyeWhite", 0.012);
    plate([[-1.12, 0.02], [-0.9, 0.1], [-0.42, 0.72], [-0.45, 1.16], [-0.86, 0.72]], "lash", 0.014); plate([[-0.42, 0.72], [0.5, 0.68], [0.62, 1.08], [-0.45, 1.16]], "lash", 0.014); plate([[0.5, 0.68], [0.95, -0.12], [1.08, 0.12], [1.42, 0.72], [0.62, 1.08]], "lash", 0.014);
    // The brow is a thin wedge that rises to the outside and falls to a point.
    const b = [[0.066, 0.606 - 0.04 * look, 0.015], [0.165, 0.63, 0.015], [0.255, 0.596, 0.004]].map(([x, y, t]) => [[s * x, y + t, onFace(x, y + t) + 0.004], [s * x, y - t * 0.7, onFace(x, y - t) + 0.016], [s * x, y - t, onFace(x, y - t) - 0.004]]);
    // Only the face of the wedge: the rest of it lies in the forehead.
    put(skin(b.map((row) => row.slice(0, 2)), "head", { colour: "lash", closed: false, flip: s < 0 }));
    if (ears !== "long") { put(ear(s, true)); continue; }
    const e = [[0.27, 0.25, -0.01], [0.3, 0.54, 0.04], [0.82, 0.66, -0.16], [0.3, 0.48, -0.13], [0.38, 0.41, -0.02]];
    put({ points: e.map(([x, y, z]) => [s * x, y, z]), faces: [{ v: [0, 4, 1], c: "skin" }, { v: [1, 4, 2], c: "lip" }, { v: [0, 2, 4], c: "skin" }, { v: [0, 3, 2], c: "skin" }, { v: [3, 1, 2], c: "skin" }].map((f) => (s < 0 ? { ...f, v: [...f.v].reverse() } : f)), bones: [], open: true });
  }
  return list;
}
