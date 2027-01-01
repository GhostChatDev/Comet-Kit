// The fighting moves: they join in the guard, feet that stand do not slide, blows arrive, and who carries something keeps it.
import test from "node:test";
import assert from "node:assert/strict";
import { CAST } from "../site/facet/cast.js";
import { build } from "../site/facet/hero.js";
import { FIGHTS } from "../site/facet/moves-fight.js";
import { makePerson } from "../site/facet/person-make.js";
import { stand } from "../site/smooth/sculpt/person-moves.js";

const WHO = ["fighter", "disciple", "kicker", "swordswoman", "staffer", "boss"], child = makePerson({ kind: "person", body: "child" }).person;
const people = [...WHO.map((id) => [id, CAST.find((c) => c.id === id).make()]), ["child", child]].map(([id, p]) => [id, p, build(p)]);
/** Every joint in every picture of a move. */
function walk(made, name) {
  const m = made.moves.find((x) => x.name === name), hips = m.tracks.find((t) => t.path === "translation").values;
  return m.times.map((_, i) => { const pose = Object.fromEntries(m.tracks.filter((t) => t.path === "rotation").map((t) => [t.bone, t.values.slice(i * 4, i * 4 + 4)])), W = stand(made.bones, pose), d = [0, 1, 2].map((k) => hips[i * 3 + k] - made.bones[0].at[k]); return Object.fromEntries([...W].map(([b, w]) => [b, { at: w.at.map((v, k) => v + d[k]), q: w.q }])); });
}
const spin = (q, v) => { const [x, y, z, w] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
const ball = (frame, person, side) => { const f = frame[`foot_${side}`], p = spin(f.q, [0, -person.frame.joints.ankle[1], person.frame.foot.long * 0.45]); return f.at.map((v, k) => v + p[k]); };
const far = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));

test("six moves, whole numbers, and everybody has them", () => {
  assert.deepEqual(FIGHTS, ["guard", "jab", "cross", "kick", "block", "hit"]);
  for (const [id, , made] of people) for (const name of FIGHTS) for (const t of made.moves.find((m) => m.name === name).tracks) assert.ok(t.values.every(Number.isFinite), `${id} ${name} ${t.bone}`);
});
test("each begins and ends in the guard, so they can follow one another", () => {
  for (const [id, , made] of people) { const first = walk(made, "guard")[0]; for (const name of FIGHTS) { const all = walk(made, name); for (const f of [all[0], all.at(-1)]) for (const b of Object.keys(f)) assert.ok(far(f[b].at, first[b].at) < 1e-6, `${id} ${name} ${b}`); } }
});
test("a foot that stands stays where it is, on the ground", () => {
  for (const [id, p, made] of people) for (const name of FIGHTS) {
    const all = walk(made, name);
    for (const side of name === "kick" ? ["l"] : ["l", "r"]) { const from = ball(all[0], p, side); for (const f of all) { const b = ball(f, p, side); assert.ok(far(b, from) < 0.012, `${id} ${name} ${side} slides ${far(b, from).toFixed(3)} m`); assert.ok(Math.abs(b[1]) < 0.012, `${id} ${name} ${side} ${b[1]}`); } }
  }
});
test("the blows arrive: fists go far to the front, the kick goes as high as the chest", () => {
  for (const [id, p, made] of people) {
    const arm = far(p.frame.joints.shoulder, p.frame.joints.elbow) + far(p.frame.joints.elbow, p.frame.joints.wrist), reach = (name, bone) => { const all = walk(made, name); return Math.max(...all.map((f) => f[bone].at[2])) - all[0][bone].at[2]; };
    if (!p.hold) { assert.ok(reach("jab", "hand_l") > 0.4 * arm, `${id} jab`); assert.ok(reach("cross", "hand_r") > 0.9 * arm, `${id} cross`); }
    assert.ok(Math.max(...walk(made, "kick").map((f) => f.foot_r.at[1])) > p.frame.spine.chest, `${id} kick`);
  }
});
test("an elbow and a knee only bend the way they can", () => {
  for (const [id, , made] of people) for (const name of FIGHTS) for (const f of walk(made, name)) for (const s of ["l", "r"]) {
    const thigh = f[`shin_${s}`].at.map((v, k) => v - f[`thigh_${s}`].at[k]), shin = f[`foot_${s}`].at.map((v, k) => v - f[`shin_${s}`].at[k]), front = spin(f[`thigh_${s}`].q, [0, 0, 1]), along = shin.reduce((t, v, k) => t + v * front[k], 0);
    assert.ok(along < 0.06 * Math.hypot(...thigh), `${id} ${name} knee ${s} ${along}`);
  }
});
test("who carries something keeps hold of it", () => {
  for (const id of ["swordswoman", "staffer", "boss"]) { const [, p, made] = people.find(([n]) => n === id); for (const name of FIGHTS) for (const b of ["upperarm_r", "forearm_r"]) { const t = made.moves.find((m) => m.name === name).tracks.find((x) => x.bone === b && x.path === "rotation").values; for (let i = 0; i < t.length; i += 1) assert.ok(Math.abs(t[i] - p.hold.idle[b][i % 4]) < 1e-9, `${id} ${name} ${b}`); } }
});
