// A tree and a creature, sculpted from their shade, and a wave that is a board.
import assert from "node:assert/strict";
import { photoTest } from "./photo_things.mjs";

// The lamp of every test picture hangs at this place (tools/make_test_photos.py); the code has to find it.
const aim = (d, most) => { const l = Math.hypot(-0.45, 0.72, 0.62), off = (Math.acos((d[0] * -0.45 + d[1] * 0.72 + d[2] * 0.62) / l) * 180) / Math.PI; assert.ok(off < most, `lamp ${off.toFixed(0)} degrees off`); };

photoTest("tree", "tree.jpg", 90, 0.8, (r, light) => {
  assert.equal(r.parts[0].form, "puff");
  assert.ok(r.parts[0].bumps.length > 50, "its lumps are sculpted");
  assert.ok(r.marks.some((m) => m.back), "the trunk is brown at the back too");
  aim(light.d, 20);
});
photoTest("wave", "wave.jpg", 90, 0.5, (r) => {
  assert.ok(r.parts[0].flat, "no lamp shades it, so it is a board");
  assert.ok(r.marks.length >= 1, "white foam");
});
photoTest("creature", "creature.png", 90, 0.75, (r, light) => {
  assert.equal(r.parts[0].form, "puff");
  assert.equal(r.marks.filter((m) => !m.back).length, 4, "belly, two eyes, nose");
  aim(light.d, 20);
});
