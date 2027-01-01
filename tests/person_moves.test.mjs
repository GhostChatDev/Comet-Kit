// The moves the low-poly people borrow (site/smooth/sculpt/person-moves.js), on their own bones.
import test from "node:test";
import assert from "node:assert/strict";
import { MAN, bonesOf } from "../site/facet/hero.js";
import { WOMAN } from "../site/facet/heroine-body.js";
import { MOVES, stand } from "../site/smooth/sculpt/person-moves.js";

const sub = (a, b) => a.map((v, k) => v - b[k]);
for (const [who, frame] of [["man", MAN], ["woman", WOMAN]]) {
  const bones = bonesOf(frame);

  test(`${who}: parents come first, left mirrors right`, () => {
    const seen = new Set();
    for (const b of bones) { assert.ok(!b.parent || seen.has(b.parent), b.name); seen.add(b.name); }
    assert.equal(bones.length, 37);
    for (const b of bones.filter((x) => x.name.endsWith("_l"))) assert.ok(Math.abs(b.at[0] + bones.find((x) => x.name === b.name.replace("_l", "_r")).at[0]) < 1e-9);
  });

  test(`${who}: moves go round without a jump, and knees bend the right way`, () => {
    assert.deepEqual(Object.keys(MOVES), ["idle", "walk", "strike"]);
    for (const [name, { pose }] of Object.entries(MOVES)) {
      const first = pose(0), last = pose(1);
      for (const bone of Object.keys(first)) for (let k = 0; k < first[bone].length; k += 1) assert.ok(Math.abs(first[bone][k] - last[bone][k]) < 1e-9, `${name} ${bone}`);
      for (let t = 0; t < 1; t += 0.05) {
        const world = stand(bones, pose(t)), knee = world.get("shin_l").at, hip = world.get("thigh_l").at, foot = world.get("foot_l").at;
        // The knee is never behind the line from hip to ankle.
        const along = (hip[1] - knee[1]) / (hip[1] - foot[1]);
        assert.ok(knee[2] >= hip[2] + (foot[2] - hip[2]) * along - 0.012, `${name} at ${t.toFixed(2)}`);
      }
    }
  });

  test(`${who}: the strike is a closed fist that lands in front of the chest`, () => {
    const at = (t) => stand(bones, MOVES.strike.pose(t)), far = (w) => w.get("hand_r").at[2] - w.get("chest").at[2], hit = at(0.43);
    assert.ok(far(hit) > 0.35 && far(at(0.27)) < 0.05, `${far(hit)} ${far(at(0.27))}`);
    assert.ok(Math.abs(hit.get("hand_r").at[1] - hit.get("upperarm_r").at[1]) < 0.12);
    const tip = (w) => Math.hypot(...sub(w.get("index2_r").at, w.get("hand_r").at));
    assert.ok(tip(hit) < tip(at(0)), "the knuckles fold");
    const rest = MOVES.idle.pose(0), start = MOVES.strike.pose(0);
    for (const bone of ["hips", "chest", "head", "hand_r", "foot_l", "foot_r"]) for (let k = 0; k < 4; k += 1) assert.ok(Math.abs(rest[bone][k] - start[bone][k]) < 0.04, bone);
  });
}
