// Heads drawn plane by plane. Everything is in shares of the head's height: y from the chin (0) to the crown (1), z to the front.
import { skin, whole, add, unit, sub, cross } from "./kit.js";

// Half rings from the middle of the face to the middle of the back of the head.
const MAN = [
  [[0, -0.005, 0.2], [0.075, -0.005, 0.19], [0.14, 0.012, 0.14], [0.17, 0.05, 0.06], [0.195, 0.11, -0.04], [0.19, 0.13, -0.16], [0.11, 0.11, -0.28], [0, 0.09, -0.31]],
  [[0, 0.022, 0.368], [0.105, 0.022, 0.352], [0.188, 0.062, 0.262], [0.22, 0.115, 0.11], [0.258, 0.2, -0.02], [0.245, 0.22, -0.18], [0.14, 0.2, -0.35], [0, 0.18, -0.38]],
  [[0, 0.12, 0.372], [0.07, 0.12, 0.352], [0.155, 0.145, 0.282], [0.24, 0.2, 0.135], [0.288, 0.29, 0], [0.275, 0.3, -0.18], [0.165, 0.28, -0.4], [0, 0.26, -0.42]],
  [[0, 0.172, 0.408], [0.052, 0.176, 0.386], [0.1, 0.186, 0.34], [0.245, 0.27, 0.16], [0.298, 0.34, 0.01], [0.292, 0.36, -0.17], [0.18, 0.36, -0.43], [0, 0.34, -0.46]],
  [[0, 0.206, 0.4], [0.05, 0.208, 0.384], [0.104, 0.196, 0.338], [0.255, 0.31, 0.175], [0.305, 0.38, 0.015], [0.302, 0.4, -0.165], [0.19, 0.41, -0.44], [0, 0.4, -0.475]],
  [[0, 0.24, 0.412], [0.048, 0.238, 0.388], [0.118, 0.232, 0.336], [0.268, 0.36, 0.192], [0.312, 0.43, 0.02], [0.312, 0.45, -0.16], [0.2, 0.46, -0.45], [0, 0.45, -0.485]],
  [[0, 0.308, 0.43], [0.058, 0.306, 0.382], [0.15, 0.32, 0.334], [0.282, 0.41, 0.205], [0.318, 0.48, 0.025], [0.32, 0.5, -0.155], [0.21, 0.51, -0.455], [0, 0.505, -0.49]],
  [[0, 0.345, 0.516], [0.044, 0.352, 0.43], [0.16, 0.4, 0.346], [0.286, 0.455, 0.224], [0.322, 0.52, 0.03], [0.325, 0.54, -0.15], [0.218, 0.56, -0.455], [0, 0.555, -0.49]],
  [[0, 0.468, 0.446], [0.04, 0.452, 0.38], [0.15, 0.452, 0.342], [0.27, 0.488, 0.24], [0.322, 0.56, 0.035], [0.33, 0.58, -0.145], [0.222, 0.61, -0.45], [0, 0.61, -0.485]],
  [[0, 0.535, 0.412], [0.046, 0.528, 0.364], [0.152, 0.532, 0.342], [0.272, 0.528, 0.244], [0.322, 0.595, 0.04], [0.332, 0.62, -0.14], [0.224, 0.665, -0.435], [0, 0.665, -0.47]],
  [[0, 0.578, 0.432], [0.058, 0.566, 0.42], [0.162, 0.6, 0.396], [0.28, 0.572, 0.262], [0.32, 0.63, 0.045], [0.332, 0.66, -0.135], [0.222, 0.72, -0.42], [0, 0.72, -0.455]],
  [[0, 0.72, 0.42], [0.07, 0.72, 0.412], [0.165, 0.712, 0.368], [0.262, 0.694, 0.232], [0.31, 0.72, 0.05], [0.318, 0.75, -0.13], [0.21, 0.81, -0.38], [0, 0.81, -0.415]],
  [[0, 0.87, 0.32], [0.07, 0.87, 0.31], [0.15, 0.856, 0.27], [0.222, 0.83, 0.16], [0.252, 0.84, 0.02], [0.25, 0.86, -0.12], [0.16, 0.905, -0.28], [0, 0.91, -0.3]],
  [[0, 0.97, 0.13], [0.04, 0.968, 0.125], [0.085, 0.962, 0.1], [0.12, 0.955, 0.05], [0.13, 0.955, -0.01], [0.12, 0.96, -0.07], [0.07, 0.975, -0.13], [0, 0.98, -0.14]],
];
// How a woman's face differs: narrower jaw, softer chin and brow, smaller nose, fuller lips.
const WOMAN = MAN.map((row, r) => row.map(([x, y, z], c) => {
  const low = r < 6 && c < 6 ? [0.9, 0.92, 0.92, 0.93, 0.94, 0.95][r] : r < 9 && c < 6 ? 0.96 : 1;
  let q = [x * low, y, z];
  if (c === 0 && r === 7) q = [0, 0.362, 0.478]; if (c === 1 && r === 7) q = [0.03, 0.362, 0.408]; if (r === 6 && c < 2) q = [x * 0.7, 0.318, z - 0.006];
  if ((r === 10 || r === 9) && c < 4) q[2] -= 0.016; if (r === 10 && c === 2) q[1] += 0.012;
  if (r === 3 && c < 2) q[2] += 0.008; if (r === 5 && c < 2) q[2] += 0.006; if (r === 1 && c < 2) q = [x * 0.92, 0.028, z - 0.012];
  return q;
}));
export const FACES = { man: MAN, woman: WOMAN };

/** place: head units -> metres. */
export const placer = ({ at, high }) => ([x, y, z]) => [at[0] + x * high, at[1] + y * high, at[2] + z * high];

const EYE = { man: { x: 0.14, y: 0.492, wide: 0.07, open: 0.046, z: 0.36 }, woman: { x: 0.144, y: 0.49, wide: 0.076, open: 0.05, z: 0.345 } };

/** The head with eyes, brows and ears: a list of pieces. */
// The man's cheek had rows lying so close that they showed as stripes: beside the nose and mouth they are drawn together.
const calm = (piece) => { const wide = 14, to = { 4: 3, 5: 3, 6: 7, 8: 7 }; return { ...piece, points: piece.points.map((p, i) => { const c = i % wide, r = Math.floor(i / wide); return c > 2 && c < 12 && r in to ? piece.points[to[r] * wide + c] : p; }) }; };

const EAR = [[0.36, 0.624, -0.035], [0.42, 0.556, -0.102], [0.394, 0.41, -0.088], [0.346, 0.322, -0.042], [0.322, 0.342, 0.012], [0.33, 0.572, 0.036]], EAR_MID = [0.372, 0.47, -0.028], EAR_ROOT = [0.27, 0.46, -0.05];
// A piece of an ear from its points and planes [three points, colour, 1 if it looks outwards]. The woman's is a size smaller.
function earPiece(s, size, at, list) {
  const points = at.map((p) => { const [x, y, z] = p.map((v, k) => [0.33, 0.47, -0.02][k] + (v - [0.33, 0.47, -0.02][k]) * size); return [s * x, y, z]; });
  const faces = list.map(([v, c, way]) => { const [a, b, d] = v.map((i) => points[i]); return { v: cross(sub(b, a), sub(d, a))[0] * s * way < 0 ? [v[0], v[2], v[1]] : v, c }; });
  return { points, faces, bones: [], open: true };
}
/** An ear that stands off the head: a rim, a darker hollow shaped like a C, a full lobe. s: 1 the left, -1 the right.
 *  `light`: for the woman's head, which has few planes: the same outline, a simpler hollow, no back where the head is. */
export function ear(s, light = false) {
  const in_ = (p, k) => p.map((v, n) => EAR_MID[n] + (v - EAR_MID[n]) * k - (n === 0 ? 0.012 : 0)), list = [];
  if (light) {
    // The hollow's corners: under the top, at the back, above the lobe, and in front, near the cheek.
    const hollow = [in_(EAR[0], 0.72), in_(EAR[2], 0.7), in_(EAR[3], 0.52), in_(EAR[5], 0.34)];
    for (const [a, b, c] of [[0, 1, 6], [1, 7, 6], [1, 2, 7], [2, 8, 7], [2, 3, 8], [3, 4, 8], [4, 9, 8], [4, 5, 9], [5, 6, 9], [5, 0, 6]]) list.push([[a, b, c], "skin", 1]);
    list.push([[6, 7, 8], "earIn", 1], [[6, 8, 9], "earIn", 1]);
    for (let i = 0; i < 3; i += 1) list.push([[i, 10, i + 1], "skin", -1]);
    return { ...earPiece(s, 0.86, [...EAR, ...hollow, EAR_ROOT], list), soft: true };
  }
  // The hollow leaves the lobe fleshy: its lowest corner stays well above it.
  const inner = EAR.map((p, i) => in_(p, i === 3 || i === 4 ? 0.5 : 0.64));
  // In front, low down, the hollow is closed by the little flap of skin before the ear.
  for (let i = 0; i < 6; i += 1) { const j = (i + 1) % 6; list.push([[i, j, 6 + j], "skin", 1], [[i, 6 + j, 6 + i], "skin", 1], [[6 + i, 6 + j, 12], i === 3 || i === 4 ? "skin" : "earIn", 1], [[i, 13, j], "skin", -1]); }
  return earPiece(s, 1, [...EAR, ...inner, [EAR_MID[0] - 0.026, EAR_MID[1], EAR_MID[2] + 0.008], EAR_ROOT], list);
}

export function head(where, { kind = "man", ears = "round", brow = 1, frown = 0.3 } = {}) {
  const to = placer(where), rows = whole(FACES[kind]), list = [], bone = [["head", 1]];
  const paint = (r, c) => { const k = Math.min(c, 13 - c); return r === 3 && k < 2 ? "lipLow" : r === 4 && k < 2 ? "lipUp" : (r === 8 || r === 9) && (k === 1 || k === 2) ? "socket" : r < 1 ? "skinDeep" : "skin"; };
  const put = (piece) => list.push({ ...piece, points: piece.points.map(to), bones: piece.points.map(() => bone) });
  put((kind === "man" ? calm : (x) => x)(skin(rows, "head", { colour: paint, top: false, bottom: true, flip: true })));
  // The neck goes down into the body.
  const E = EYE[kind];
  for (const s of [1, -1]) {
    // An eye is a few flat plates laid into its socket: white, iris, pupil, light, and the dark line of the lashes.
    const slope = 0.56, p = (x, y, out) => [s * (E.x + x * E.wide), E.y + y * E.open, E.z - Math.max(0, x) * E.wide * slope - Math.abs(x) * 0.006 + out], w = kind === "woman";
    // Both sides begin at the same corner, so that the two eyes are cut into the same triangles.
    const plate = (pts, colour, out) => put({ points: pts.map(([x, y]) => p(x, y, out)), faces: [{ v: s > 0 ? pts.map((_, i) => (i + pts.length - 1) % pts.length) : pts.map((_, i) => i).reverse(), c: colour }], bones: [] });
    plate([[-1, -0.35], [-0.35, -1], [0.45, -1], [1, 0.1], [0.5, 0.9], [-0.45, 0.95]], "eyeWhite", 0.004);
    const wide = w ? 0.47 : 0.43, tall = w ? 0.98 : 0.96;
    plate([[-wide, -tall * 0.72], [0, -tall], [wide, -tall * 0.72], [wide, tall * 0.8], [-wide, tall * 0.8]].map(([x, y]) => [x + 0.02, y]), "iris", 0.0055);
    plate([[-0.18, -0.36], [0.2, -0.36], [0.2, 0.5], [-0.18, 0.5]], "pupil", 0.007); plate([[-0.3, 0.2], [-0.02, 0.2], [-0.02, 0.62], [-0.3, 0.62]], "light", 0.0085);
    const lash = w ? 0.42 : 0.2; plate([[-1.08, 0.1], [-0.45, 0.78], [0.5, 0.72], [1.02, -0.02], [w ? 1.42 : 1.12, 0.62], [0.56, 0.95 + lash], [-0.5, 1.0 + lash]], "lash", 0.0095);
    // The brow is a wedge that stands off the bone.
    const by = kind === "woman" ? 0.592 : 0.586, b = [[0.05, by - 0.03 * frown, 0.424], [0.165, by + 0.03, 0.402], [0.268, by - 0.002, 0.29]], thick = (kind === "woman" ? 0.017 : 0.028) * brow;
    const strip = b.map(([x, y, z], i) => { const t = thick * [1, 0.95, 0.35][i]; return [[s * x, y + t, z + 0.002], [s * x, y - t * 0.8, z + 0.016], [s * x, y - t, z - 0.004]]; });
    put(skin(strip, "head", { colour: "brow", top: true, bottom: true, flip: s < 0 }));
    // Ears.
    if (ears !== "long") { put(ear(s)); continue; }
    const [a, b1, tip, d, m] = [[0.31, 0.44, 0.0], [0.33, 0.56, 0.03], [0.62, 0.7, -0.16], [0.322, 0.62, -0.09], [0.35, 0.5, -0.05]].map(([x, y, z]) => [s * x, y, z]);
    const shell = { points: [a, b1, tip, d, [s * 0.37, 0.545, -0.018], [s * 0.36, 0.52, -0.07]], faces: [{ v: [0, 4, 1], c: "skin" }, { v: [1, 4, 2], c: "skin" }, { v: [0, 2, 4], c: "earIn" }, { v: [0, 5, 2], c: "skin" }, { v: [5, 3, 2], c: "skin" }, { v: [3, 1, 2], c: "skin" }] };
    put({ ...shell, faces: shell.faces.map((f) => (s > 0 ? { ...f, v: [...f.v].reverse() } : f)), bones: [] });
  }
  if (kind === "man") put({ points: [[-0.088, 0.214, 0.398], [-0.035, 0.206, 0.42], [0.035, 0.206, 0.42], [0.088, 0.214, 0.398], [0.035, 0.19, 0.418], [-0.035, 0.19, 0.418]], faces: [{ v: [0, 5, 4, 3, 2, 1], c: "lipLow" }], bones: [], open: true });
  return list;
}

/** A lock of hair or beard: a wedge that runs along drawn places, [x, y, z, width, thickness], and ends in a point. */
export function lock(where, line, { colour = "hair", side = [1, 0, 0], bone = "head" } = {}) {
  const to = placer(where), rows = line.map(([x, y, z, w, t], i) => {
    const p = [x, y, z], next = line[Math.min(line.length - 1, i + 1)], last = line[Math.max(0, i - 1)], d = unit(sub(next, last)), across = unit(cross(cross(d, side), d)), out = unit(cross(d, across));
    return [add(add(p, across, w), out, 0), add(p, out, t), add(add(p, across, -w), out, 0), add(p, out, -t * 0.7)];
  });
  const piece = skin(rows, bone, { colour, top: true, bottom: true });
  return { ...piece, points: piece.points.map(to) };
}
