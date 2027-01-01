// The new body keeps its surface detail, and the ponytail hangs on its own two bones.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { readKit, buildPerson, lookOf, cleanPerson } from "../site/person-kit.js";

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
