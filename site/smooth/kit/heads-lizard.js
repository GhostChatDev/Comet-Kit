// The scaly heads: dragon and dinosaur, in the measures of the hand made dragon (middle y 1.82).
import { eyes, brows, mouth, nostrils, blush } from "./face.js";

const skin = { bone: "head" };

function lizard(b, w, f, snout) {
  b.ball("head", f(0, 1.82, 0.08), f.len([0.6, 0.5, 0.52]), "skin", { ...skin, blend: 0.12 });
  b.ball("snout", f(0, 1.61, snout.z), f.len(snout.size), "skin", { ...skin, blend: 0.2 * f.k });
  b.ball("cheek", f(0.34, 1.64, 0.29), f.len([0.23, 0.2, 0.23]), "skin", { ...skin, blend: 0.15 * f.k, mirror: true });
  b.ball("brow", f(0.27, 2.09, 0.385), f.len([0.2, 0.1, 0.15]), "skin", { ...skin, blend: 0.22 * f.k, mirror: true, turn: [0, 0, -6] });
}

function looks(b, w, f) {
  const [ex, ey] = f(0.265, 1.915, 0);
  const eye = eyes(b, w, { x: ex, y: ey, r: 0.15 * f.k, iris: "iris", yaw: 12 });
  brows(b, w, eye, "brow");
  return eye;
}

/** Small dragon: a short round snout, two little fangs, frilled ears. */
function dragon(b, w, f) {
  lizard(b, w, f, { z: 0.5, size: [0.34, 0.215, 0.33] });
  b.mesh("ears", { swept: true });
  b.bone("ear", "head", f(0.5, 1.95, 0), true);
  const points = [[0.46, 1.84, 0], [0.56, 1.832, -0.018], [0.67, 1.865, -0.041], [0.77, 1.93, -0.07], [0.916, 2.109, -0.124], [0.95, 2.18, -0.14], [0.843, 2.191, -0.11], [0.71, 2.174, -0.076], [0.6, 2.15, -0.05], [0.495, 2.117, -0.021], [0.46, 2.08, -0.01], [0.443, 1.908, 0.001]];
  b.part("ear", "sheet", { points: f.all(points), thick: 0.085 * f.k, bow: 0.085 * f.k, hub: f(0.64, 2, -0.02), inner: "accent" }, "skin", { mesh: "ears", mirror: true, bone: "ear" });
  const eye = looks(b, w, f);
  nostrils(b, f(0, 1.715, 0)[1], 0.075 * f.k, 0.022 * f.k, "nostril");
  mouth(b, w, f(0, 1.585, 0)[1], { wide: 0.235 * f.k, high: 0.13 * f.k, plain: "big smile", fangs: true, inside: "mouth", tongue: "tongue" });
  blush(b, eye, "blush");
  return eye;
}

/** A dinosaur: a long heavy snout with a row of teeth, and no ears. */
function dinosaur(b, w, f) {
  lizard(b, w, f, { z: 0.54, size: [0.39, 0.25, 0.4] });
  const eye = looks(b, w, f);
  nostrils(b, f(0, 1.735, 0)[1], 0.11 * f.k, 0.025 * f.k, "nostril");
  mouth(b, w, f(0, 1.57, 0)[1], { wide: 0.27 * f.k, high: 0.12 * f.k, plain: "big smile", teeth: 1, inside: "mouth", tongue: "tongue" });
  blush(b, eye, "blush");
  return eye;
}

export const LIZARDS = { dragon, dinosaur };
