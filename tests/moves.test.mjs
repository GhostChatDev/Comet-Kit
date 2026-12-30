// Idle, walk and strike for the block heroes. node --test tests/moves.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { CAST, heroOf } from "../site/cast.js";
import { dress } from "../site/looks.js";
import { MOVES, rigOf, poseAt, transformsOf } from "../site/rig.js";
import { partNames } from "../site/part-groups.js";

const heroes = CAST.map(([, words]) => [words, dress(heroOf(words), "blocks")]);
// Where a point of a part is at this moment, in the game's directions: x right, y up, z front.
const moved = ({ m, t }, p) => [0, 1, 2].map((r) => m[r][0] * p[0] + m[r][1] * p[1] + m[r][2] * p[2] + t[r]);
const corners = (drawn, name) => drawn.parts.filter((p) => p.name === name).flatMap((p) =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [p.at[0] + (n & 1) * p.size[0], p.at[2] + ((n >> 1) & 1) * p.size[2], p.at[1] + (n >> 2) * p.size[1]]));
const at = (drawn, name, move, t) => {
  const rig = rigOf(drawn), all = transformsOf(rig, poseAt(rig, move, t));
  return corners(drawn, name).map((c) => moved(all[rig.of[name]], c));
};
const mean = (list, i) => list.reduce((n, p) => n + p[i], 0) / list.length;

test("every part of every hero hangs on a joint, and parents come first", () => {
  for (const [words, drawn] of heroes) {
    const rig = rigOf(drawn), names = rig.joints.map((j) => j.name);
    for (const part of partNames(drawn)) assert.ok(names.includes(rig.of[part]), `${words}: ${part}`);
    rig.joints.forEach((j, i) => assert.ok(!j.parent || names.indexOf(j.parent) < i, j.name));
  }
});

test("standing still nothing moves, and every move ends where it began", () => {
  const drawn = heroes[0][1], rig = rigOf(drawn);
  for (const { m, t } of Object.values(transformsOf(rig, {}))) assert.deepEqual([m, t], [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0, 0, 0]]);
  assert.deepEqual(MOVES.map((m) => m.id), ["idle", "walk", "strike"]);
  for (const { id } of MOVES) assert.deepEqual(poseAt(rig, id, 0), poseAt(rig, id, 1), id);
});

test("walking swings the legs in turn, keeps the feet by the ground and lifts them forward", () => {
  for (const [words, drawn] of heroes) {
    let ahead = 0, behind = 0, lowest = Infinity;
    for (let f = 0; f < 8; f += 1) {
      const left = at(drawn, "boot_l", "walk", f / 8), right = at(drawn, "boot_r", "walk", f / 8);
      ahead = Math.max(ahead, mean(left, 2) - mean(right, 2));
      behind = Math.min(behind, mean(left, 2) - mean(right, 2));
      const low = Math.min(...[...left, ...right].map((p) => p[1]));
      lowest = Math.min(lowest, low);
      assert.ok(low < 3.5, `${words} frame ${f}: both feet in the air (${low})`);
    }
    assert.ok(ahead > 6 && behind < -6, `${words}: steps ${ahead} ${behind}`);
    assert.ok(lowest > -3, `${words}: a foot goes ${lowest} under the ground`);
  }
});

test("a strike raises the weapon hand high, then brings it down in front", () => {
  const drawn = heroes.find(([w]) => w === "knight")[1];
  const rest = at(drawn, "hand_r", "strike", 0), up = at(drawn, "hand_r", "strike", 0.35), hit = at(drawn, "hand_r", "strike", 0.55);
  assert.ok(mean(up, 1) > mean(rest, 1) + 15, "raised");
  assert.ok(mean(hit, 2) > mean(rest, 2) + 6 && mean(hit, 1) < mean(up, 1) - 6, "down in front");
  const tip = (list) => list.reduce((far, p) => (p[2] > far[2] ? p : far));
  assert.ok(tip(at(drawn, "sword", "strike", 0.55))[2] > mean(hit, 2) + 12, "the blade leads");
});

test("the staff and the bow are used from the hand that holds them", () => {
  for (const [words, part] of [["wizard", "staff"], ["archer", "tool"]]) {
    const drawn = heroes.find(([w]) => w === words)[1];
    assert.equal(rigOf(drawn).of[part], "hand_l");
    assert.ok(mean(at(drawn, "hand_l", "strike", 0.55), 2) > mean(at(drawn, "hand_l", "strike", 0), 2) + 6, words);
  }
});
