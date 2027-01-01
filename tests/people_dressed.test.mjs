// The person of the People page is always a dressed adult: seen from eight sides, at both ends of
// every slider, no skin of the trunk is seen through or in front of the clothes.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CHOICES, SLIDERS, readKit, buildPerson } from "../site/person-kit.js";
import { bare } from "../site/person-bare.js";

const b = fs.readFileSync(process.env.KIT || new URL("../site/assets/people/kit.glb", import.meta.url));
const kit = readKit(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
const mixes = [{ shape: 1, muscle: 1, weight: 1, shoulders: 1 }, { shape: -1, muscle: -1, weight: -1, hips: -1, shoulders: -1 }, { shape: -1, weight: 1, hips: 1, shoulders: 1 }];

test("always dressed: no skin of the trunk is seen from any side, at any slider", () => {
  for (const outfit of CHOICES.outfit) for (const sliders of [{}, ...SLIDERS.filter((s) => !s.face).flatMap(({ id }) => [{ [id]: -1 }, { [id]: 1 }]), ...mixes]) {
    const { meshes, joints, bones } = buildPerson(kit, { outfit, sliders }, { morphs: [] }), neckline = joints[bones.indexOf("neck")][1] - 0.02;
    assert.ok(meshes.length > 8);
    for (let k = 0; k < 8; k += 1) { const found = bare(meshes, (k / 8) * 2 * Math.PI, neckline); assert.equal(found.length, 0, `${outfit} ${JSON.stringify(sliders)} from ${k * 45} degrees: ${found.length} corners, at ${found.slice(0, 3).join(" | ")}`); }
  }
});
