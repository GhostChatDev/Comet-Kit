// The clay look: form, light net, pictures, bones, soft skin and swinging cloth. node --test tests/clay.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { CAST, heroOf } from "../site/cast.js";
import { dress } from "../site/looks.js";
import { boxAt, clay, piecesOf, wayOut } from "../clay/form.mjs";
import { lumps, pressed } from "../clay/hands.mjs";
import { clayBody, clayMoves, skinIn } from "../clay/make.mjs";
import { spinOf } from "../clay/file.mjs";
import { matrixIn, onto, turned } from "../site/turns.js";

const quick = { net: 2, size: 256 };
const made = Object.fromEntries(["knight", "ninja", "archer"].map((h) => [h, clayBody(heroOf(h), quick)]));
const movesOf = Object.fromEntries(Object.entries(made).map(([h, m]) => [h, clayMoves(m, true)]));
const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test("boxes that touch melt without a seam, and a corner is round", () => {
  const box = (min, max) => ({ min, max, soft: 1 }), two = [box([0, 0, 0], [10, 6, 10]), box([0, 6, 0], [10, 12, 10])], one = [box([0, 0, 0], [10, 12, 10])];
  for (const y of [5, 6, 7]) assert.ok(Math.abs(clay(two, 9.9, y, 5) - clay(one, 9.9, y, 5)) < 1e-9);
  assert.ok(Math.abs(clay(one, 10, 6, 5) - 0.5) < 0.01, "a flat side stays where the box had it");
  assert.ok(clay(one, 9.8, 11.8, 9.8) < 0.3, "the corner is gone");
  assert.ok(wayOut(one, 10, 6, 5)[0] > 0.99);
  assert.equal(boxAt([box([0, 0, 0], [9, 9, 9]), box([2, 2, 2], [4, 4, 4])], 3, 3, 3), 1, "the last colour laid there");
});

test("the marks of hands are the same each time, shallow, and without a jump", () => {
  let most = 0;
  for (let i = 0; i < 400; i += 1) {
    const p = [i * 0.37, i * 0.11 - 7, 3 - i * 0.23], h = pressed(...p);
    assert.equal(h, pressed(...p));
    assert.ok(h > -0.05 && h < 0.25 && Math.abs(lumps(...p)) <= 1);
    most = Math.max(most, Math.abs(pressed(p[0] + 0.01, p[1], p[2]) - h));
  }
  assert.ok(most < 0.02, `${most}`);
});

test("every hero is closed, light and as tall as in blocks; its layout has no two places on one dot", () => {
  for (const [, words] of CAST) {
    const { nets, skin, tall, body } = clayBody(heroOf(words), { size: 512 }), high = Math.max(...body.pieces.flatMap((p) => p.boxes.map((b) => b.max[1])));
    assert.ok(Math.abs(tall - high) < 1.5, `${words}: ${tall} and ${high}`);
    assert.ok(skin.idx.length / 3 < 20000, `${words}: ${skin.idx.length / 3} triangles`);
    assert.ok(skin.uv.every((v) => v >= 0 && v <= 1));
    for (const net of nets) { // closed: every edge has a face on both sides, by the place of its ends
      const at = (v) => [0, 1, 2].map((c) => Math.round(net.pos[v * 3 + c] * 1e3)).join(), edges = new Map();
      for (let t = 0; t < net.idx.length; t += 3) for (let k = 0; k < 3; k += 1) { const [a, b] = [at(net.idx[t + k]), at(net.idx[t + ((k + 1) % 3)])]; edges.set(`${a}>${b}`, (edges.get(`${a}>${b}`) || 0) + 1); }
      for (const [edge, n] of edges) { const [a, b] = edge.split(">"); assert.equal(edges.get(`${b}>${a}`) || 0, n, `${words} ${net.piece.name}`); }
    }
    const boxes = nets.flatMap((net) => net.patches.map(({ from, to }) => { const u = [], v = []; for (let i = from; i < to; i += 1) { u.push(net.uv[i * 2]); v.push(net.uv[i * 2 + 1]); } return [Math.min(...u), Math.min(...v), Math.max(...u), Math.max(...v)]; }));
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => assert.ok(a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1], words)));
  }
});

test("the bones are a family with the hips on top; about twenty, and cloth has four of its own", () => {
  const { bones } = made.knight.family, up = Object.fromEntries(bones.map((b) => [b.name, b.parent]));
  assert.deepEqual([up.belly, up.chest, up.head, up.arm_l, up.fore_l, up.hand_l, up.cape_1, up.cape_4], ["hips", "belly", "chest", "chest", "arm_l", "fore_l", "chest", "cape_3"]);
  assert.equal(bones.length, 21);
  bones.forEach((b, i) => assert.ok(!b.parent || bones.findIndex((p) => p.name === b.parent) < i, "a parent comes before its children"));
  assert.ok(made.ninja.family.chain && !made.ninja.family.chain.sheet, "a scarf is a chain");
  assert.equal(made.archer.family.chain, null, "a quiver is not cloth");
});

test("each point of the skin listens to one or two bones, wholly", () => {
  const { skin, family } = made.knight, two = new Set();
  for (let i = 0; i < skin.weights.length; i += 4) {
    assert.ok(Math.abs(skin.weights[i] + skin.weights[i + 1] - 1) < 1e-6);
    if (skin.weights[i + 1] > 0.2 && skin.weights[i + 1] < 0.8) two.add(`${family.bones[skin.joints[i]].name}+${family.bones[skin.joints[i + 1]].name}`);
  }
  for (const pair of ["arm_l+fore_l", "leg_r+shin_r", "belly+hips", "cape_2+cape_3"]) assert.ok(two.has(pair), `${[...two]}`);
});

test("standing still the skin is as it was made, and a bent elbow does not tear", () => {
  const { skin, family } = made.archer, still = Object.fromEntries(family.bones.map((b) => [b.name, { m: matrixIn([0, 0, 0]), p: b.pivot }]));
  skinIn(skin, family, still).forEach((v, i) => assert.ok(Math.abs(v - skin.pos[i]) < 1e-3));
  const punch = movesOf.archer.find((m) => m.id === "punch"), bent = skinIn(skin, family, punch.poses[Math.floor(punch.poses.length * 0.3)]);
  let worst = 0;
  for (let t = 0; t < skin.idx.length; t += 3) for (const [a, b] of [[0, 1], [1, 2]]) {
    const [p, q] = [skin.idx[t + a] * 3, skin.idx[t + b] * 3], was = far(skin.pos.slice(p, p + 3), skin.pos.slice(q, q + 3));
    if (was > 0.5) worst = Math.max(worst, far(bent.slice(p, p + 3), bent.slice(q, q + 3)) / was);
  }
  assert.ok(worst < 3.5, `the longest stretch is ${worst.toFixed(1)}`);
});

test("30 poses a second; a loop ends as it began, a single move goes back to its stand", () => {
  for (const [words, moves] of Object.entries(movesOf)) for (const { id, times, poses } of moves) {
    assert.ok(Math.abs(times[1] - 1 / 30) < 0.004, `${id} ${times[1]}`);
    for (const { name } of made[words].family.bones) assert.ok(far(poses[0][name].p, poses.at(-1)[name].p) < 1.7, `${words} ${id} ${name}: ${far(poses[0][name].p, poses.at(-1)[name].p)}`);
  }
});

test("cloth hangs when the hero stands, streams back when it runs, never stands up, and keeps its length", () => {
  const { chain } = made.knight.family, end = (pose) => turned(pose.cape_4.m, chain.dir.map((v) => v * chain.long)).map((v, i) => v + pose.cape_4.p[i]);
  const back = (id) => { const { poses } = movesOf.knight.find((m) => m.id === id); return poses.reduce((s, p) => s + p.cape_1.p[2] - end(p)[2], 0) / poses.length; };
  assert.ok(back("idle") < 5 && back("sprint") > back("idle") + 6, `${back("idle")} ${back("sprint")}`);
  for (const words of ["knight", "ninja"]) for (const { id, poses } of movesOf[words]) for (const pose of poses) for (const n of [1, 2, 3]) {
    const [a, b] = [pose[`cape_${n}`].p, pose[`cape_${n + 1}`].p];
    assert.ok(Math.abs(far(a, b) - made[words].family.chain.long) < 0.6, `${words} ${id}: ${far(a, b)}`);
    assert.ok(b[1] < a[1] + 5, `${words} ${id}`);
  }
});

test("turns: the short way from one direction to another, and back from a turn to its quaternion", () => {
  for (const d of [[0, -1, 0], [0, 1, 0], [0.6, -0.8, 0], [0, 0, -1]]) turned(onto([0, -1, 0], d), [0, -1, 0]).forEach((v, i) => assert.ok(Math.abs(v - d[i]) < 1e-6, `${d}`));
  for (const a of [[0, 0, 0], [180, 0, 0], [30, 170, -60]]) assert.ok(Math.abs(Math.hypot(...spinOf(matrixIn(a))) - 1) < 1e-6);
});
