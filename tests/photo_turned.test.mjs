// A mug and a lamp: turned things, whose hidden sides follow from their form.
import assert from "node:assert/strict";
import { photoTest } from "./photo_things.mjs";

// The lamp of every test picture hangs at this place (tools/make_test_photos.py); the code has to find it.
const aim = (d, most) => { const l = Math.hypot(-0.45, 0.72, 0.62), off = (Math.acos((d[0] * -0.45 + d[1] * 0.72 + d[2] * 0.62) / l) * 180) / Math.PI; assert.ok(off < most, `lamp ${off.toFixed(0)} degrees off`); };

photoTest("mug", "mug.jpg", 90, 0.98, (r) => {
  assert.equal(r.parts[0].form, "turn");
  assert.ok(r.parts[0].open, "open at the top");
  assert.equal(r.parts.length, 2, "a body and a handle");
  assert.ok(Math.abs(r.pitch - 20) < 4 && r.far > 350 && r.far < 800, `the camera was 20 degrees above and 550 away, found ${r.pitch} and ${r.far}`);
});
photoTest("lamp", "lamp.jpg", 90, 0.94, (r, light) => {
  assert.equal(r.parts[0].form, "turn");
  assert.equal(r.marks.filter((m) => m.band).length, 2, "stem and foot have their own paint");
  assert.ok(Math.abs(r.pitch - 8) < 3 && r.far > 330 && r.far < 650, `the camera was 8 degrees above and 440 away, found ${r.pitch} and ${r.far}`);
  aim(light.d, 12);
});
