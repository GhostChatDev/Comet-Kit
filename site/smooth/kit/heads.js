// Heads of the furry animals. Each is written in the measures of one hand made head (its middle at
// y 1.52) and moved and sized by the frame `f` to the body it is put on.
import { eyes, brows, mouth, nose, whiskers, blush, buckTeeth } from "./face.js";
import { pointedEars, roundEars, floppyEars, longEars } from "./ears.js";

const skin = { bone: "head" };
const two = { mirror: true, bone: "head" };

function skull(b, f, size, cheek) {
  b.ball("head", f(0, 1.52, 0), f.len(size), "skin", { ...skin, blend: 0.08 * f.k });
  if (cheek) b.ball("cheek", f(0.31, 1.37, 0.08), f.len(cheek), "skin", { ...two, blend: 0.14 * f.k });
}
const tuft = (b, f, id, from, to, r) => b.limb(id, f(...from), f(...to), f.len(r), "skin", { ...two, blend: 0.07 * f.k });
const ridge = (b, f) => b.ball("brow ridge", f(0.23, 1.72, 0.325), f.len([0.17, 0.09, 0.13]), "skin", { ...two, blend: 0.17 * f.k });
const bulge = (b, f, id, at, size, mirror = false) => b.ball(id, f(...at), f.len(size), "skin", { bone: "head", blend: 0.07 * f.k, mirror });

/** The eyes, brows and warm cheeks all these heads share. */
function looks(b, w, f, { x = 0.235, y = 1.535, r = 0.135, pupil = "round" } = {}) {
  const [ex, ey] = f(x, y, 0);
  const eye = eyes(b, w, { x: ex, y: ey, r: r * f.k, iris: "iris", pupil, yaw: 14 });
  brows(b, w, eye, "brow", 0.9);
  blush(b, eye, "blush");
  return eye;
}

function cat(b, w, f) {
  skull(b, f, [0.625, 0.5, 0.48], [0.27, 0.19, 0.27]);
  tuft(b, f, "cheek tuft", [0.45, 1.405, 0.08], [0.585, 1.375, 0.06], [0.085, 0.036]);
  tuft(b, f, "cheek tuft low", [0.43, 1.33, 0.08], [0.56, 1.275, 0.06], [0.08, 0.03]);
  bulge(b, f, "muzzle", [0.074, 1.335, 0.466], [0.11, 0.087, 0.09], true);
  bulge(b, f, "chin", [0, 1.255, 0.4], [0.09, 0.06, 0.075]);
  pointedEars(b, f);
  ridge(b, f);
  const eye = looks(b, w, f, { pupil: "slit" });
  b.dot("belly", f(0, 1.29, 0.5), f.len([0.22, 0.115, 0.17]), { soft: 0.008 });
  nose(b, f(0, 1.385, 0)[1], f.len([0.052, 0.034, 0.032]), "pink");
  mouth(b, w, f(0, 1.315, 0)[1], { wide: 0.115 * f.k, high: 0.07 * f.k, plain: "calm", shape: "cat", weight: 1.1, lip: "lash", tongue: "tongue" });
  whiskers(b, f, f(0, 1.32, 0)[1], 0.1 * f.k, "white");
  for (const [x, y] of [[0.09, 1.345], [0.12, 1.33], [0.09, 1.31]]) {
    const [px, py] = f(x, y, 0);
    b.dot("fleck", [px, py, b.front(px, py, 0.5) - 0.002], f.len([0.008, 0.008, 0.013]), { soft: 0.003, mirror: true, dent: 0.003 });
  }
  return eye;
}

function fox(b, w, f) {
  skull(b, f, [0.6, 0.48, 0.47], [0.27, 0.18, 0.26]);
  tuft(b, f, "cheek tuft", [0.42, 1.4, 0.08], [0.68, 1.37, 0.03], [0.1, 0.03]);
  tuft(b, f, "cheek tuft low", [0.4, 1.3, 0.1], [0.6, 1.22, 0.06], [0.09, 0.025]);
  b.limb("muzzle", f(0, 1.39, 0.3), f(0, 1.33, 0.66), f.len([0.19, 0.075]), "skin", { bone: "head", blend: 0.1 * f.k });
  bulge(b, f, "chin", [0, 1.26, 0.42], [0.1, 0.065, 0.12]);
  pointedEars(b, f, { tall: 1.3, wide: 1.15, tip: "dark" });
  ridge(b, f);
  const eye = looks(b, w, f, { y: 1.55, pupil: "slit" });
  b.dot("white", f(0, 1.24, 0.52), f.len([0.2, 0.11, 0.25]), { soft: 0.008 });
  b.dot("white", f(0.36, 1.27, 0.25), f.len([0.27, 0.15, 0.3]), { soft: 0.01, mirror: true });
  nose(b, f(0, 1.375, 0)[1], f.len([0.06, 0.045, 0.045]), "nose");
  mouth(b, w, f(0, 1.265, 0)[1], { wide: 0.095 * f.k, high: 0.06 * f.k, plain: "smile", lip: "lash", tongue: "tongue" });
  return eye;
}

function dog(b, w, f) {
  skull(b, f, [0.58, 0.5, 0.48], [0.25, 0.18, 0.25]);
  b.ball("muzzle", f(0, 1.34, 0.4), f.len([0.27, 0.19, 0.27]), "skin", { bone: "head", blend: 0.09 * f.k });
  floppyEars(b, f);
  ridge(b, f);
  const eye = looks(b, w, f, { y: 1.57, x: 0.23, r: 0.128 });
  b.dot("belly", f(0, 1.28, 0.56), f.len([0.25, 0.16, 0.25]), { soft: 0.008 });
  // A blaze up the brow.
  b.stroke("belly", [f(0, 1.45, 0.66), f(0, 1.65, 0.47), f(0, 1.86, 0.35)], f.len([0.09, 0.055, 0.02]), { soft: 0.008 });
  nose(b, f(0, 1.43, 0)[1], f.len([0.095, 0.065, 0.055]), "nose");
  mouth(b, w, f(0, 1.29, 0)[1], { wide: 0.14 * f.k, high: 0.095 * f.k, plain: "big smile", inside: "mouth", tongue: "tongue" });
  return eye;
}

function bear(b, w, f) {
  skull(b, f, [0.61, 0.53, 0.5], [0.25, 0.19, 0.25]);
  b.ball("muzzle", f(0, 1.34, 0.43), f.len([0.24, 0.17, 0.18]), "skin", { bone: "head", blend: 0.06 * f.k });
  roundEars(b, f);
  ridge(b, f);
  const eye = looks(b, w, f, { y: 1.58, x: 0.23, r: 0.115 });
  b.dot("belly", f(0, 1.33, 0.56), f.len([0.23, 0.165, 0.2]), { soft: 0.006 });
  nose(b, f(0, 1.42, 0)[1], f.len([0.09, 0.062, 0.05]), "nose");
  mouth(b, w, f(0, 1.29, 0)[1], { wide: 0.11 * f.k, high: 0.075 * f.k, plain: "smile", lip: "lash", tongue: "tongue" });
  return eye;
}

function rabbit(b, w, f) {
  skull(b, f, [0.56, 0.5, 0.47], [0.27, 0.2, 0.27]);
  tuft(b, f, "cheek tuft", [0.42, 1.36, 0.08], [0.57, 1.31, 0.05], [0.09, 0.035]);
  bulge(b, f, "muzzle", [0.07, 1.34, 0.45], [0.105, 0.085, 0.09], true);
  bulge(b, f, "chin", [0, 1.25, 0.39], [0.09, 0.06, 0.075]);
  longEars(b, f);
  const eye = looks(b, w, f, { r: 0.14 });
  b.dot("belly", f(0, 1.29, 0.5), f.len([0.2, 0.11, 0.17]), { soft: 0.008 });
  nose(b, f(0, 1.39, 0)[1], f.len([0.055, 0.036, 0.032]), "pink");
  const lips = mouth(b, w, f(0, 1.32, 0)[1], { wide: 0.1 * f.k, high: 0.065 * f.k, plain: "calm", shape: "cat", weight: 1.1, lip: "lash", tongue: "tongue" });
  if (lips.mood === "calm" || lips.mood === "smile") buckTeeth(b, f, f(0, 1.262, 0)[1]);
  whiskers(b, f, f(0, 1.32, 0)[1], 0.1 * f.k, "white");
  return eye;
}

export const HEADS = { cat, fox, dog, bear, rabbit };
