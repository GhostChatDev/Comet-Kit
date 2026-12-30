// The faces of people: the numbers that shape them, the light, and the pictures on the skin.
import test from "node:test";
import assert from "node:assert/strict";
import { FACE, landmarks, lipLine, eyeEdge, earPoint, browAt, points3d } from "../site/smooth/sculpt/body-head.js";
import { LIGHTS, shade, toLinear, toSrgb, soften } from "../site/smooth/sculpt/look-light.js";

const NEW = ["eyeY", "eyeX", "eyeW", "eyeH", "mouthY", "mouthW", "noseY", "noseZ", "noseW", "browY", "browArch", "corner", "lipUp", "lipLow", "earX", "earY", "earS", "headW", "headH"];

test("every new face number is there, starts at nothing and moves something", () => {
  const read = (face) => {
    const m = landmarks(face), p = points3d(m);
    return JSON.stringify([p, browAt(m, 0.62), browAt(m, 1), earPoint(m, 1, 405), lipLine(m, m.mouth.w), eyeEdge(m, 0.3)]);
  };
  const plain = read({});
  for (const k of NEW) {
    assert.equal(FACE[k], 0, k);
    assert.notEqual(read({ [k]: 1 }), plain, k);
  }
});

test("a smile lifts the corners of the mouth well above its middle", () => {
  const lift = (smile) => { const m = landmarks({ smile }); return lipLine(m, m.mouth.w) - lipLine(m, 0); };
  assert.ok(lift(1) > 0.035, `${lift(1)}`);
  assert.ok(Math.abs(lift(0)) < 0.004);
});

test("the face points are on the form, both sides alike", () => {
  const p = points3d(landmarks({}));
  for (const name of ["eye_out", "iris", "brow_peak", "mouth"]) {
    assert.ok(Math.abs(p[`${name}R`] ? p[`${name}R`][0] + p[`${name}L`][0] : p[name.replace("_", "R_")][0] + p[name.replace("_", "L_")][0]) < 1e-9, name);
  }
  assert.ok(Object.values(p).every((q) => q.every(Number.isFinite)));
  assert.ok(p.nose_tip[2] > p.bridge[2] && p.chin[1] < p.lip_bot[1]);
});

test("light is worked in linear light and sent out as sRGB", () => {
  assert.ok(Math.abs(toSrgb(toLinear(128)) - 128) < 1e-9);
  assert.ok(toLinear(128) < 0.23 && toLinear(128) > 0.2);
  assert.equal(soften(0.5), 0.5);
  assert.ok(soften(3) < 1 && soften(3) > soften(0.9));
  const lit = shade([0, 0, 1], [0.5, 0.3, 0.2]), dark = shade([0, 0, 1], [0.5, 0.3, 0.2], { shadow: 0 });
  // Shade turns warm: red is left when green and blue are nearly gone.
  assert.ok(dark[0] / lit[0] > 1.6 * (dark[1] / lit[1]), `${dark} ${lit}`);
  assert.ok(shade([0, 0, 1], [0.5, 0.3, 0.2], { shadow: 0 })[0] < shade([0, 0, 1], [0.5, 0.3, 0.2])[0] / 2);
});
