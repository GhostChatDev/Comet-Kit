// The same things on a table in front of a wall, as a phone would take them (tools/phone_photos.py): two backgrounds with
// a line between them, a shadow, noise, sharp rims, more contrast. These are made pictures, not real photos.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readPicture } from "../photo/read.mjs";
import { studyPicture } from "../photo/study.mjs";
import { netsOf } from "../photo/solid.mjs";
import { photoTest } from "./photo_things.mjs";

const photo = (name) => readPicture(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "photos", name)));

photoTest("mug", "mug_phone.jpg", 88, 0.9, (r) => {
  assert.equal(r.parts[0].form, "turn");
  assert.ok(r.parts[0].open, "one can look into it");
  assert.equal(r.parts.length, 2, "a cup and a handle");
  assert.equal(Object.keys(r.palette).length, 1, "one blue: no paint from the wood or the shade");
});
photoTest("creature", "creature_phone.jpg", 85, 0.68, (r) => {
  assert.equal(r.marks.filter((m) => !m.back && m.colour === "black").length, 2, "two whole eyes");
  assert.ok(Object.keys(r.palette).length <= 4, `orange, cream, black, brown: ${Object.keys(r.palette)}`);
});

test("a table is told from the thing: wood or white, the hole of a handle opens, a white belly stays", () => {
  // Is this place of the picture the thing? Places as shares of the box round the thing.
  const at = (s, x, y) => s.thing.mask[Math.round(s.frame.top + (s.frame.low - s.frame.top) * y) * s.picture.width + Math.round(s.frame.left + (s.frame.right - s.frame.left) * x)];
  for (const file of ["mug_phone.jpg", "mug_white.jpg"]) {
    const s = studyPicture(photo(file)), box = (s.frame.right - s.frame.left) / (s.frame.low - s.frame.top);
    assert.ok(s.thing.table, file);
    assert.equal(at(s, 0.84, 0.45), 0, `${file}: through the handle one sees the wall`);
    assert.equal(at(s, 0.35, 0.5), 1, file);
    assert.ok(Math.abs(box - 1.02) < 0.04, `${file}: no table and no shadow hangs on it, ${box}`);
    assert.equal(s.names.join(), "blue");
  }
  const bird = studyPicture(photo("bird_phone.jpg"));
  assert.ok(bird.thing.table);
  assert.equal(at(bird, 0.5, 0.65), 1, "its white belly is paint, though the wall is pale too");
  assert.ok(!studyPicture(photo("bird.jpg")).thing.table, "one plain wall is no table");
});

test("a ridge is as smooth whichever way it runs", () => {
  const ridge = (way) => Array.from({ length: 21 }, (_, k) => [(k - 10) * 2 * way, 50 + (k - 10) * 2, 5, 3]);
  const rough = [1, -1].map((way) => {
    const [net] = netsOf({ palette: { a: "#808080" }, parts: [{ name: "a", form: "puff", colour: "a", lines: [[[-40, 10], [40, 10], [40, 90], [-40, 90]]], bumps: ridge(way) }], marks: [] }, { shade: false }), p = net.pos;
    // The sharpest bend between two triangles on the ridge: teeth show here.
    const face = (t) => { const [a, b, c] = [0, 1, 2].map((k) => net.idx[t + k] * 3), u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), v = [0, 1, 2].map((k) => p[c + k] - p[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map((x) => x / l); };
    const edges = new Map();
    let sum = 0, many = 0;
    for (let t = 0; t < net.idx.length; t += 3) for (let k = 0; k < 3; k += 1) {
      const a = net.idx[t + k], b = net.idx[t + ((k + 1) % 3)], key = Math.min(a, b) * 1e6 + Math.max(a, b), x = p[a * 3], y = p[a * 3 + 1];
      if (p[a * 3 + 2] < 0 || Math.abs(x) > 18 || Math.abs(y - 50 - x * way) > 7) continue;
      const n = face(t), old = edges.get(key);
      if (old) { sum += 1 - n[0] * old[0] - n[1] * old[1] - n[2] * old[2]; many += 1; } else edges.set(key, n);
    }
    return sum / many;
  });
  if (process.env.SAY) console.log("SAY ridge", rough);
  assert.ok(Math.max(...rough) / Math.min(...rough) < 1.15, `both ways: ${rough}`);
});
