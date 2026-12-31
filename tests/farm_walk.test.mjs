// The home page says "Walk around a small farm": the robot really walks, round things and not through them.
// Run: node --test tests/farm_walk.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { START, hits, pathTo, solidsOf, stepTo, stepWalk } from "../site/farm-walk.js";
import { placed, unplaced } from "../site/myfarm-store.js";

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const scene = JSON.parse(read("art/farm.json"));
const metas = Object.fromEntries([...new Set(scene.things.map((t) => t.thing))].map((n) => [n, JSON.parse(read(`art/${n}_strip.json`))]));
const solids = solidsOf(scene.things, metas);

/** Walk with a fixed step until there, never inside a thing on the way. */
function walk(to) {
  let robot = { ...START, path: pathTo(START, to, solids) };
  for (let i = 0; i < 3000 && robot.path.length; i += 1) {
    robot = stepTo(robot, 1 / 60, solids);
    assert.ok(!hits(robot.x, robot.y, solids), `inside a thing at ${robot.x}, ${robot.y}`);
  }
  assert.equal(robot.path.length, 0, "it arrives");
  return robot;
}

test("the start is free, and the page keeps its promise", () => {
  assert.ok(!hits(START.x, START.y, solids));
  assert.match(read("site/index.html"), /Walk around a small farm/);
  assert.match(read("site/farm.html"), /farm\.js/);
  assert.match(read("site/farm.js"), /farm-walk\.js/);
});

test("a tap behind the barn is reached by going round it", () => {
  const robot = walk({ x: 0, y: -112 });
  assert.ok(Math.hypot(robot.x, robot.y + 112) < 1);
});

test("through the gate into the field, past the crops", () => {
  const robot = walk({ x: 62, y: 76 });
  assert.ok(Math.hypot(robot.x - 62, robot.y - 76) < 1);
});

test("a tap on a house ends beside it, a tap outside ends on the grass", () => {
  const near = walk({ x: -88, y: -52 });
  assert.ok(Math.hypot(near.x + 88, near.y + 52) < 45);
  const edge = walk({ x: 900, y: 20 });
  assert.ok(edge.x <= 150 && edge.x > 100);
});

test("keys walk the way the screen shows, however the farm is turned", () => {
  for (const turn of [0, 0.6, 2.5, -1.9]) {
    const from = { x: -60, y: 20 };
    const robot = stepWalk({ ...from, heading: 0 }, [1, 0], turn, 0.1, []);
    const [ax, ay] = placed(from.x, from.y, turn), [bx, by] = placed(robot.x, robot.y, turn);
    assert.ok(bx - ax > 2 && Math.abs(by - ay) < 1e-6, `turn ${turn}`);
  }
});

test("keys slide along a wall and never leave the grass", () => {
  let robot = { x: 0, y: -24, heading: 0 };
  for (let i = 0; i < 120; i += 1) robot = stepWalk(robot, [0.7, -0.7], 0, 1 / 60, solids);
  assert.ok(robot.x > 20, "it slides along the barn");
  for (let i = 0; i < 900; i += 1) {
    robot = stepWalk(robot, [0, 1], 0, 1 / 60, solids);
    assert.ok(!hits(robot.x, robot.y, solids) && Math.abs(robot.x) <= 150 && Math.abs(robot.y) <= 130);
  }
});

test("a tap's spot is the spot under the finger", () => {
  const [x, y] = unplaced(...placed(40, 20, 0.8), 0.8);
  assert.ok(Math.hypot(x - 40, y - 20) < 1e-9);
});
