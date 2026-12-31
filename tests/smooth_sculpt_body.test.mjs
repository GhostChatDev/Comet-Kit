// Block-out and retopology of people: a net of four sided faces laid on the body's formula.
import test from "node:test";
import assert from "node:assert/strict";
import { makePerson } from "../site/smooth/sculpt/body-make.js";
import { measureNet, bend, jointHealth } from "../site/smooth/sculpt/body-check.js";
import { blockOut } from "../site/smooth/sculpt/body-block.js";
import { measure } from "../site/smooth/sculpt/body-measure.js";
import { unit, sub } from "../site/smooth/sculpt/body-loft.js";
import { PEOPLE } from "../site/smooth/sculpt/body-people.js";
import { layout, layoutHealth } from "../site/smooth/sculpt/body-uv.js";

const [woman, man] = PEOPLE;
const made = new Map();
const person = (who) => made.get(who) || made.set(who, makePerson(who)).get(who);

test("people are grown and five to seven heads high", () => {
  assert.equal(measure({ age: 7, heads: 2 }).body.age, 18);
  assert.equal(measure({ heads: 2 }).body.heads, 5);
  assert.equal(measure({ heads: 9 }).body.heads, 7);
});

test("the net is all four sided, within 20,000 triangles, open only at the eyes", () => {
  for (const who of [woman, man]) {
    const P = person(who), n = measureNet(P, P.field.distance);
    assert.equal(n.quadShare, 1);
    assert.ok(n.triangles <= 20500 && n.triangles > 17000, `${n.triangles}`);
    assert.equal(n.badEdges, 0);
    assert.ok(n.openEdges > 0 && n.openEdges < 70, `${n.openEdges}`);
    assert.ok(n.offMean < 0.001 && n.off99 < 0.012, `${n.offMean} ${n.off99}`);
    assert.ok(n.minAngle1 > 12 && n.maxAngle99 < 168, `${n.minAngle1} ${n.maxAngle99}`);
    assert.ok(P.positions.every(Number.isFinite) && P.normals.every(Number.isFinite));
  }
});

test("bone weights add up to one, both sides alike, every finger has its own", () => {
  const P = person(woman), bones = new Set();
  for (const list of P.weights) {
    assert.ok(Math.abs(list.reduce((s, [, w]) => s + w, 0) - 1) < 1e-6 && list.length <= 4);
    for (const [bone] of list) bones.add(bone);
  }
  for (const side of ["l", "r"]) for (const f of ["index", "middle", "ring", "little", "thumb"]) assert.ok(bones.has(`${f}_${side}`), `${f}_${side}`);
  const wide = [0, 0];
  for (let i = 0; i < P.positions.length; i += 3) { wide[0] = Math.min(wide[0], P.positions[i]); wide[1] = Math.max(wide[1], P.positions[i]); }
  assert.ok(Math.abs(wide[0] + wide[1]) < 0.001);
});

test("a bent knee and elbow keep most of their thickness", () => {
  const P = person(woman), J = P.measure.joints;
  for (const [pivot, a, b, axis, below, r] of [
    [J.elbow, J.shoulder, J.wrist, [0, 0, 1], ["forearm_l", "hand_l", "index_l", "middle_l", "ring_l", "little_l", "thumb_l"], P.measure.w.arm],
    [J.knee, J.hip, J.ankle, [1, 0, 0], ["shin_l", "foot_l"], P.measure.w.leg * 0.62],
  ]) {
    const down = unit(sub(b, pivot)), tip = down.map((v, i) => v + pivot[i]);
    const turned = bend({ positions: Float32Array.from(tip), weights: [[[below[0], 1]]] }, below, pivot, axis, 90);
    const h = jointHealth(P, bend(P, below, pivot, axis, 90), pivot, unit(sub(a, pivot)), down, unit(sub([...turned], pivot)), r);
    assert.ok(h.thickness > 0.75 && h.stretch < 3, JSON.stringify(h));
  }
});

test("six faces really differ and the same person comes out the same", () => {
  assert.deepEqual(makePerson(woman).positions, person(woman).positions);
  // The tip of the nose and the chin, per head height.
  const faces = PEOPLE.map((who) => {
    const m = measure(who.body);
    return { m, P: person(who) };
  }).map(({ m, P }) => {
    let nose = -9;
    for (let i = 0; i < P.positions.length; i += 3) if (Math.abs(P.positions[i]) < 1e-6 && Math.abs(P.positions[i + 1] - m.y.head + 0.18 * m.H) < 0.08 * m.H) nose = Math.max(nose, P.positions[i + 2] / m.H);
    return [nose, P.field.marks.eye.w, P.field.marks.mouth.w, P.field.marks.nose.w];
  });
  for (let a = 0; a < faces.length; a += 1) for (let b = a + 1; b < faces.length; b += 1) {
    assert.ok(faces[a].some((v, i) => Math.abs(v - faces[b][i]) > 0.004), `${PEOPLE[a].name} ${PEOPLE[b].name}`);
  }
});

test("the block-out is flat sided solids the height of the person", () => {
  const P = person(man), B = blockOut(P.measure, P.field);
  assert.ok(B.indices.length / 3 > 300 && B.indices.length / 3 < 4000);
  let top = 0;
  for (let i = 1; i < B.positions.length; i += 3) top = Math.max(top, B.positions[i]);
  assert.ok(Math.abs(top - P.measure.height) < 0.05, `${top}`);
});

test("the template brings its own flat layout, hardly turned over or doubled", () => {
  const P = person(woman), L = layout(P, P.measure), h = layoutHealth(L);
  assert.ok(h.turned < 0.03 && h.twice < 0.02, JSON.stringify(h));
  for (const face of L.faceUv) assert.ok(face.length === 4 && face.flat().every((v) => v >= 0 && v <= 1));
});
