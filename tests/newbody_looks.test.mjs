// The new body keeps its surface detail, the ponytail hangs on its own two bones, no hair hides an eye.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CHOICES, readKit, buildPerson, lookOf, cleanPerson } from "../site/person-kit.js";

const site = new URL("../site/", import.meta.url), b = fs.readFileSync(new URL("assets/people/kit.glb", site));
const kit = readKit(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));

test("skin, jacket, t-shirt and jeans keep their surface-detail pictures", () => {
  for (const mat of ["head", "arms", "jacket", "tshirt", "jeans"]) {
    const { normal } = lookOf(cleanPerson({}), mat);
    assert.ok(normal && fs.existsSync(new URL(normal, site)), mat);
  }
});

test("the ponytail hangs on the two tail bones, one below the other", () => {
  const got = buildPerson(kit, { hair: "tail" }, { morphs: [] }), hair = got.meshes.find((m) => m.mat === "hair-tail");
  const one = got.bones.indexOf("tail1"), two = got.bones.indexOf("tail2");
  for (const bone of [one, two]) assert.ok(hair.joints.filter((j, i) => j === bone && hair.weights[i] > 128).length > 100, got.bones[bone]);
  assert.ok(got.joints[two][1] < got.joints[one][1] - 0.05, "the second bone is lower");
});

test("every hair leaves both eyes free, seen from the front", () => {
  for (const hair of CHOICES.hair) for (const sliders of [{}, { head: 1, eyes: 1 }, { head: -1, eyes: -1 }, { shape: 1 }, { shape: -1 }]) {
    const { meshes } = buildPerson(kit, { hair, sliders }, { morphs: [] }), iris = meshes.find((m) => m.mat === "iris").positions, { positions: P, indices: T } = meshes.find((m) => m.mat.startsWith("hair"));
    let seen = 0;
    for (let i = 0; i < iris.length; i += 3) {
      const [x, y, z] = iris.slice(i, i + 3);
      for (let t = 0; t < T.length; t += 3) {
        const [a, b, c] = [T[t] * 3, T[t + 1] * 3, T[t + 2] * 3];
        // The hair face as it is seen from the front: is this point of the eye inside it, and behind it?
        const side = (p, q) => (P[q] - P[p]) * (y - P[p + 1]) - (P[q + 1] - P[p + 1]) * (x - P[p]), s = [side(a, b), side(b, c), side(c, a)];
        if (s.every((v) => v > 0) || s.every((v) => v < 0)) assert.ok(Math.max(P[a + 2], P[b + 2], P[c + 2]) < z, `${hair} ${JSON.stringify(sliders)}: hair before the eye at ${[x, y, z].map((v) => v.toFixed(3))}`);
      }
      seen += 1;
    }
    assert.ok(seen > 50, "the eyes were looked at");
  }
});
