// Moves with weight: wind up, a fast middle, a held pose, settle; feet on the ground.
// node --test tests/hero_moves.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { CAST, heroOf } from "../site/cast.js";
import { dress } from "../site/looks.js";
import { rigOf, poseAt, transformsOf } from "../site/rig.js";
import { ALL_MOVES, movePose, travelOf } from "../site/moves-more.js";

const heroes = CAST.map(([, words]) => [words, rigOf(dress(heroOf(words), "blocks"))]);
const knight = heroes[0][1];
const apply = ({ m, t }, p) => [0, 1, 2].map((r) => m[r][0] * p[0] + m[r][1] * p[1] + m[r][2] * p[2] + t[r]);
const sole = (rig, move, t) => {
  const all = transformsOf(rig, movePose(rig, move, t));
  return Math.min(...["l", "r"].flatMap((s) => rig.soles[s].map((p) => apply(all[`boot_${s}`], p)[1])));
};
const hand = (rig, side, move, t) => {
  const joint = rig.joints.find((j) => j.name === `hand_${side}`);
  return apply(transformsOf(rig, movePose(rig, move, t))[joint.name], joint.pivot);
};
const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test("eight moves, each with a name, a time and a number of pictures", () => {
  assert.deepEqual(ALL_MOVES.map((m) => m.id), ["idle", "walk", "run", "jump", "strike", "dash", "hurt", "win"]);
  for (const m of ALL_MOVES) assert.ok(m.label && m.seconds > 0 && m.frames >= 8, m.id);
});

test("every move of every hero ends where it began and keeps its feet out of the ground", () => {
  for (const [words, rig] of heroes) for (const { id } of ALL_MOVES) {
    assert.deepEqual(movePose(rig, id, 0), movePose(rig, id, 1), `${words} ${id}`);
    for (let f = 0; f < 20; f += 1) assert.ok(sole(rig, id, f / 20) > -3, `${words} ${id} ${f}`);
  }
});

test("the new moves stand on the ground, except the jump, which leaves it", () => {
  for (const [words, rig] of heroes) {
    for (const id of ["jump", "dash", "hurt"]) assert.ok(Math.abs(sole(rig, id, 0.15)) < 0.01, `${words} ${id}`);
    assert.ok(sole(rig, "jump", 0.5) > 8, `${words}: up ${sole(rig, "jump", 0.5)}`);
  }
});

test("a strike winds up, goes fast, holds and settles; the body leads and the head follows", () => {
  const speed = (from, to) => far(hand(knight, "r", "strike", from), hand(knight, "r", "strike", to)) / (to - from);
  assert.ok(speed(0.5, 0.55) > speed(0.15, 0.2) * 1.5, "the middle is fast");
  assert.ok(speed(0.45, 0.5) < speed(0.5, 0.55), "and speeds up into the blow");
  assert.ok(speed(0.62, 0.72) < 1, "the pose is held");
  const turn = (joint, t) => poseAt(knight, "strike", t)[joint]?.ry || 0;
  const done = (joint, t) => (turn(joint, t) - turn(joint, 0.45)) / (turn(joint, 0.55) - turn(joint, 0.45));
  assert.ok(done("chest", 0.5) > done("head", 0.5) + 0.2, "the chest is ahead of the head");
});

test("the arm that carries something swings less than a free one", () => {
  const rig = heroes.find(([w]) => w === "wizard")[1];
  assert.deepEqual(rig.carries, ["l"]);
  const most = (side) => Math.max(...[0, 1, 2, 3, 4, 5, 6, 7].map((f) => Math.abs(poseAt(rig, "walk", f / 8)[`arm_${side}`].fwd)));
  assert.ok(most("l") < most("r") * 0.8, `${most("l")} ${most("r")}`);
});

test("walking and running say how far to move after each picture, so feet do not slide", () => {
  for (const id of ["walk", "run"]) {
    const travel = travelOf(knight, id, 8);
    assert.equal(travel.length, 8);
    assert.ok(travel.every((v) => v >= 0) && travel.reduce((a, b) => a + b) > 10, `${id} ${travel}`);
  }
  assert.ok(travelOf(knight, "idle", 12).every((v) => v === 0));
});

test("a planted foot moves back by the same step on every picture, so a game can follow it", () => {
  for (const [words, rig] of heroes) for (const id of ["walk", "run"]) {
    const travel = travelOf(rig, id, 8);
    assert.ok(Math.max(...travel) - Math.min(...travel) <= 0.25 && travel[0] > 2, `${words} ${id} ${travel}`);
  }
});

test("hurt throws the arms back, a raised fist stays beside the head, the staff comes far down", () => {
  for (const side of ["l", "r"]) assert.ok(hand(knight, side, "hurt", 0.3)[2] < hand(knight, side, "hurt", 0)[2] - 4, `hurt ${side}`);
  for (const [words, rig] of heroes) {
    const head = rig.joints.find((j) => j.name === "head").pivot[0], fist = hand(rig, "r", "win", 0.42)[0];
    assert.ok(Math.abs(fist - head) > 12, `${words}: fist ${fist}, head ${head}`);
  }
  const wizard = heroes.find(([w]) => w === "wizard")[1];
  const top = (t) => { const j = wizard.joints.find((x) => x.name === "hand_l"), p = j.pivot; return apply(transformsOf(wizard, movePose(wizard, "strike", t)).hand_l, [p[0], p[1] + 30, p[2]]); };
  assert.ok(top(0.35)[1] - top(0.55)[1] > 25, `staff ${top(0.35)[1]} ${top(0.55)[1]}`);
});
