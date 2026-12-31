// The outfit: jacket, trousers and boots as form, sewn lines and baked pictures.
import test from "node:test";
import assert from "node:assert/strict";
import { makePerson } from "../site/smooth/sculpt/body-make.js";
import { PEOPLE } from "../site/smooth/sculpt/body-people.js";
import { dressedBody } from "../site/smooth/sculpt/wear-mesh.js";
import { bootForm } from "../site/smooth/sculpt/wear-boots.js";
import { jacketLines } from "../site/smooth/sculpt/wear-lines.js";
import { torsoFold } from "../site/smooth/sculpt/wear-form.js";

const who = PEOPLE[1], person = makePerson(who), { measure: m } = person;
const [body, left, right] = dressedBody(person, who.look, { size: 256 });

test("jacket and trousers are one mesh, each boot its own, all with three pictures", () => {
  assert.deepEqual([body.name, left.name, right.name], ["body", "boot_l", "boot_r"]);
  for (const mesh of [body, left, right]) {
    assert.ok(mesh.positions.every(Number.isFinite) && mesh.normals.every(Number.isFinite), mesh.name);
    assert.ok(mesh.uv.every((v) => v >= 0 && v <= 1), mesh.name);
    for (const map of [mesh.map, mesh.normalMap, mesh.roughMap]) assert.equal(map.rgb.length, map.w * map.h * 3);
  }
  assert.ok((body.indices.length + left.indices.length + right.indices.length) / 3 < 21000);
});

test("on everyone the jacket stands out over the trousers at its hem, above the fork", () => {
  for (const one of PEOPLE) {
    const { measure: M, field: F } = one === who ? person : makePerson(one);
    assert.ok(M.y.hem > M.y.crotch + 0.05 && M.y.hem < M.y.waist, one.name);
    // Measured from beside the hip: further out hang the hands.
    const wide = (y) => { let x = M.w.hip * 1.4; while (x > 0 && F.distance(x, y, 0) > 0) x -= 0.0005; return x; };
    assert.ok(wide(M.y.hem + 0.012) > wide(M.y.hem - 0.012) + 0.003, `${one.name} ${wide(M.y.hem + 0.012)} ${wide(M.y.hem - 0.012)}`);
  }
});

test("the boots stand flat on the ground, wider at the sole than above it, and mirror each other", () => {
  const form = bootForm(m), low = (mesh) => mesh.positions.reduce((s, v, i) => (i % 3 === 1 ? Math.min(s, v) : s), 9);
  assert.ok(Math.abs(low(left)) < 0.004 && Math.abs(low(right)) < 0.004);
  const wide = (y) => { let x = 0.2; while (x > 0 && form.distance(x, y, form.L * 0.7) > 0) x -= 0.0005; return x; };
  assert.ok(wide(0.02) > wide(0.05) + 0.003);
  for (let i = 0; i < 90; i += 3) assert.ok(Math.abs(left.positions[i] + right.positions[i]) < 1e-6);
});

test("the breast pocket is on one side only, the welt pockets on both", () => {
  const relief = (side) => {
    let most = 0;
    for (let x = 0.03; x < m.w.chest; x += 0.002) for (let y = m.y.chest - 0.1; y < m.y.chest + 0.08; y += 0.002) most = Math.max(most, jacketLines(side * x, y, 0.15, m).h);
    return most;
  };
  assert.ok(relief(1) > relief(-1) + 0.001);
  const at = [m.w.chest * 0.8 - 0.02, m.y.hem + 0.041 * m.s + 0.028 * m.s + 0.03];
  assert.equal(jacketLines(at[0], at[1], 0.15, m).h.toFixed(6), jacketLines(-at[0], at[1], 0.15, m).h.toFixed(6));
});

test("folds change smoothly: no step across the chest", () => {
  for (let y = m.y.waist; y < m.y.shoulder - 0.01; y += 0.001) {
    const step = Math.abs(torsoFold(0.12, y + 0.001, 0.14, m) - torsoFold(0.12, y, 0.14, m));
    assert.ok(step < 0.0008, `${step} at ${y}`);
  }
});

test("hands are skin with pictures of their own, and no finger lies on another in the layout", async () => {
  const { handMesh } = await import("../site/smooth/sculpt/skin-hand.js");
  const hands = handMesh(person, [203, 163, 131], { size: 128 });
  assert.equal(hands.map.rgb.length, 128 * 128 * 3);
  assert.equal(hands.weights.length, hands.positions.length / 3);
  for (const w of hands.weights) assert.ok(Math.abs(w.reduce((sum, [, k]) => sum + k, 0) - 1) < 1e-6 && w.length <= 4);
  // The left hand's own faces: the right one is its mirror and shares the picture.
  const half = hands.indices.length / 2, mesh = { uv: hands.uv, indices: hands.indices.slice(0, half) }, n = 512, owner = new Uint8Array(n * n);
  for (let i = 0; i < half; i += 1) assert.ok(hands.positions[hands.indices[i] * 3] > 0 && hands.positions[hands.indices[half + i] * 3] < 0);
  let twice = 0, all = 0;
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [mesh.uv[mesh.indices[t + k] * 2] * n, mesh.uv[mesh.indices[t + k] * 2 + 1] * n]), area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (let y = Math.floor(Math.min(a[1], b[1], c[1])); y <= Math.max(a[1], b[1], c[1]); y += 1) for (let x = Math.floor(Math.min(a[0], b[0], c[0])); x <= Math.max(a[0], b[0], c[0]); x += 1) {
      const X = x + 0.5, Y = y + 0.5, u = ((b[0] - X) * (c[1] - Y) - (b[1] - Y) * (c[0] - X)) / area, v = ((c[0] - X) * (a[1] - Y) - (c[1] - Y) * (a[0] - X)) / area;
      if (u < 0.003 || v < 0.003 || u + v > 0.997) continue;
      all += 1; twice += owner[y * n + x]; owner[y * n + x] = 1;
    }
  }
  assert.ok(twice / all < 0.01, `${twice} of ${all}`);
});

test("five kinds of shoes: closed, on the ground, each with a sole of its own, and hands that are slim, strong or bony", async () => {
  const { SHOES } = await import("../site/smooth/sculpt/shoe-form.js"), { boots } = await import("../site/smooth/sculpt/wear-boots.js"), { handKind } = await import("../site/smooth/sculpt/hand-form.js"), { finisher } = await import("../site/smooth/sculpt/wear-paint.js");
  const lengths = new Set();
  for (const kind of Object.keys(SHOES)) {
    const [one] = boots(person, { boots: [90, 60, 40], shoes: kind }, finisher(m.s, {}), { size: 32 }), P = one.positions, I = one.indices, form = bootForm(m, kind);
    lengths.add(I.length + ":" + form.K.sole);
    let low = 9, wrong = 0, seen = 0;
    for (let i = 1; i < P.length; i += 3) low = Math.min(low, P[i]);
    assert.ok(Math.abs(low) < 0.004, `${kind} stands at ${low}`);
    // Seen from outside every face of the upper and the sole's side looks out.
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((i) => P[I[t + k] * 3 + i])), u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], area = Math.hypot(...n);
      if (area < 1e-9 || one.normals[I[t] * 3 + 1] < -0.5 || one.uv[I[t] * 2 + 1] > 0.76) continue;
      seen += 1; wrong += n.reduce((sum, v, i) => sum + v * one.normals[I[t] * 3 + i], 0) < 0;
    }
    assert.ok(seen > 700 && wrong / seen < 0.005, `${kind}: ${wrong} of ${seen} look in`);
  }
  assert.equal(lengths.size, 5);
  const of = (muscle, fat, old, man) => handKind({ body: { muscle, fat }, old, man }), slim = of(0.2, 0.1, 0, 0), strong = of(0.9, 0.2, 0, 1), old = of(0.3, 0.2, 0.9, 1), soft = of(0.3, 0.7, 0, 0);
  assert.ok(strong.strong > slim.strong + 0.4 && old.bony > slim.bony + 0.4 && soft.full > 0.6 && soft.bony < 0.1);
});
