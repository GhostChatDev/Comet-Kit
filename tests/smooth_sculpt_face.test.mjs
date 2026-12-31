// The faces of people: the numbers that shape them, the light, and the pictures on the skin.
import test from "node:test";
import assert from "node:assert/strict";
import { FACE, landmarks, lipLine, eyeEdge, earPoint, browAt, points3d } from "../site/smooth/sculpt/body-head.js";
import { LIGHTS, shade, toLinear, toSrgb, soften } from "../site/smooth/sculpt/look-light.js";
import { PEOPLE } from "../site/smooth/sculpt/body-people.js";
import { dressPerson } from "../site/smooth/sculpt/skin-person.js";
import { personGlb } from "../site/smooth/sculpt/skin-glb.js";
import { CATCH } from "../site/smooth/sculpt/eye-look.js";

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

const [woman] = PEOPLE;
let dressed;
const dress = () => (dressed ||= dressPerson(woman, { size: 256 }));

test("the baked head has its own flat layout and three pictures with life in them", () => {
  const head = dress().meshes[0];
  assert.ok(head.uv.every((v) => v >= 0 && v <= 1));
  assert.equal(head.tangents.length, (head.positions.length / 3) * 4);
  for (const picture of [head.map, head.normalMap, head.roughMap]) assert.equal(picture.rgb.length, 256 * 256 * 3);
  assert.ok(new Set(head.map.rgb.filter((_, i) => i % 97 === 0)).size > 40);
  // Lips and skin shine differently.
  assert.ok(new Set(head.roughMap.rgb.filter((_, i) => i % 3 === 1)).size > 4);
});

test("an eye's catch light sits up and to the left in both eyes, from one picture", () => {
  const eyes = dress().meshes.filter((m) => m.kind === "eye");
  assert.equal(eyes.length, 2);
  assert.equal(eyes[0].map, eyes[1].map);
  const { w, rgb, iris } = eyes[0].map;
  const at = (x, y) => rgb[(Math.round((1 - y) * w / 2) * w + Math.round((x + 1) * w / 2)) * 3];
  assert.ok(at(CATCH[0] * iris, CATCH[1] * iris) > 240);
  assert.ok(at(-CATCH[0] * iris, CATCH[1] * iris) < 200);
});

test("the person saves as a plain GLB with its pictures and alpha", async () => {
  const soft = { kind: "hair", positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1], indices: [0, 1, 2], uv: [0, 0, 1, 0, 0, 1], map: { w: 1, h: 1, rgba: Uint8Array.of(9, 9, 9, 128) }, alphaTest: 0.5, both: true };
  const file = await personGlb([...dress().meshes, soft]);
  const view = new DataView(file.buffer);
  assert.equal(view.getUint32(0, true), 0x46546c67);
  assert.equal(view.getUint32(8, true), file.length);
  const json = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + view.getUint32(12, true))));
  const head = json.materials[0];
  assert.ok(head.pbrMetallicRoughness.baseColorTexture && head.pbrMetallicRoughness.metallicRoughnessTexture && head.normalTexture);
  const last = json.materials.at(-1);
  assert.deepEqual([last.alphaMode, last.alphaCutoff, last.doubleSided], ["MASK", 0.5, true]);
  for (const a of json.accessors) assert.ok(a.count > 0);
});

test("a new person's face lies between two parents, and no two people are alike", async () => {
  const { faceTable } = await import("../site/smooth/sculpt/face-people.js"), { shiftAt } = await import("../site/smooth/sculpt/face-warp.js"), { personFromWords } = await import("../site/smooth/sculpt/person-words.js");
  const [a, b, half] = [{ like: "Tamsin" }, { like: "Noor" }, { like: "Tamsin", mix: ["Noor", 0.5] }].map(faceTable);
  for (const p of [[0.1, -0.2, 0.4], [0.2, 0.05, 0.3], [0, -0.3, 0.45]]) { const [x, y, z] = [a, b, half].map((t) => shiftAt(t.waves, ...p)); z.forEach((v, k) => assert.ok(Math.abs(v - (x[k] + y[k]) / 2) < 1e-9)); }
  assert.equal(faceTable({ like: "Tamsin", mix: ["nobody", 0.5] }), a);
  const seen = new Set();
  for (const words of ["a man", "a tall man", "a man with brown hair", "a young man", "a woman", "a tall woman", "a woman with brown hair", "an old woman", "an old man"]) {
    const { person } = personFromWords(words); assert.ok(faceTable(person).waves.length > 100 && Object.values(person.face).flat(2).every(Number.isFinite), words); seen.add(JSON.stringify([person.like, person.mix, person.face.jaw]));
  }
  assert.equal(seen.size, 9);
});
