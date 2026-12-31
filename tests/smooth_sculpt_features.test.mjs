// The sculpted features of a face: lips and nose wings that stand out, drawn brows, and a flat
// layout in which no patch lies on another.
import test from "node:test";
import assert from "node:assert/strict";
import { landmarks, headField, lipLine, browAt } from "../site/smooth/sculpt/body-head.js";
import { PEOPLE } from "../site/smooth/sculpt/body-people.js";
import { makePerson } from "../site/smooth/sculpt/body-make.js";
import { headMesh } from "../site/smooth/sculpt/skin-bake.js";
import { shade } from "../site/smooth/sculpt/look-light.js";

const marksOf = (who) => landmarks(who.face, who.body.sex === "m" ? 1 : 0, 0);
/** How far the form comes to the front at x, y. */
const front = (form, x, y) => { let z = 0.7; while (z > 0 && form(x, y, z) > 0) z -= 0.0005; return z; };

// Measured against the size of each person's own lips.
test("both lips stand out from the line between them and from the skin under them", () => {
  for (const who of PEOPLE) {
    const m = marksOf(who), form = headField(m), line = lipLine(m, 0.02), { lip } = m.mouth;
    const at = (d) => front(form, 0.02, line + d);
    assert.ok(at(lip * 0.5) > at(0) + lip * 0.3, `${who.name}: upper lip`);
    assert.ok(at(-lip * 0.7) > at(0) + lip * 0.3, `${who.name}: lower lip`);
    assert.ok(at(-lip * 0.7) > at(-lip * 2.3) + lip * 0.4, `${who.name}: under the lip`);
  }
});

test("the wings of the nose stand out from the cheek beside them", () => {
  for (const who of PEOPLE) {
    const m = marksOf(who), form = headField(m), y = m.nose.y - 0.02;
    assert.ok(front(form, m.nose.w * 1.2, y) > front(form, m.nose.w * 2.2, y) + 0.015, who.name);
  }
});

test("a drawn brow is read through all its places, without a kink", () => {
  for (const who of PEOPLE) {
    const m = marksOf(who), drawn = who.face.browLine;
    drawn.forEach((p, i) => browAt(m, i / (drawn.length - 1)).forEach((v, k) => assert.ok(Math.abs(v - p[k]) < 1e-9, who.name)));
    const slope = (bu) => { const a = browAt(m, bu - 0.01), b = browAt(m, bu + 0.01); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
    for (let bu = 0.05; bu < 0.93; bu += 0.02) assert.ok(Math.abs(slope(bu + 0.02) - slope(bu)) < 0.16, `${who.name} at ${bu.toFixed(2)}`);
  }
});

test("no patch of the head's layout lies on itself or on another", () => {
  for (const who of [PEOPLE[0], PEOPLE[5]]) {
    const mesh = headMesh(makePerson(who)), n = 512, owner = new Int32Array(n * n).fill(-1);
    let twice = 0, all = 0;
    for (let t = 0; t < mesh.indices.length / 3; t += 1) {
      if (mesh.chartOf[t] === "mouth") continue; // the closed pocket behind the lips is never seen
      const [a, b, c] = [0, 1, 2].map((k) => { const v = mesh.indices[t * 3 + k]; return [mesh.uv[v * 2] * n, mesh.uv[v * 2 + 1] * n]; });
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      for (let y = Math.floor(Math.min(a[1], b[1], c[1])); y <= Math.max(a[1], b[1], c[1]); y += 1) {
        for (let x = Math.floor(Math.min(a[0], b[0], c[0])); x <= Math.max(a[0], b[0], c[0]); x += 1) {
          const X = x + 0.5, Y = y + 0.5;
          const u = ((b[0] - X) * (c[1] - Y) - (b[1] - Y) * (c[0] - X)) / area, v = ((c[0] - X) * (a[1] - Y) - (c[1] - Y) * (a[0] - X)) / area;
          if (u < 0.002 || v < 0.002 || u + v > 0.998) continue;
          all += 1;
          if (owner[y * n + x] >= 0) twice += 1;
          owner[y * n + x] = t;
        }
      }
    }
    assert.ok(all > 20000);
    assert.equal(twice, 0, `${who.name}: ${twice} dots belong to two triangles`);
  }
});

test("the light from behind goes out where it cannot reach", () => {
  const n = [0.95, 0, 0.312], skin = [0.4, 0.25, 0.2];
  assert.ok(shade(n, skin, { edge: 0 })[2] < shade(n, skin, { edge: 1 })[2]);
  assert.deepEqual(shade([0, 0, 1], skin, { edge: 0 }), shade([0, 0, 1], skin, { edge: 1 }));
});

test("no hair style is bald at the back, in the full and in the light model", async () => {
  const { dressHair } = await import("../site/smooth/sculpt/body-hair.js"), { makePerson: make } = await import("../site/smooth/sculpt/body-make.js"), { PEOPLE: all } = await import("../site/smooth/sculpt/body-people.js"), { HAIR } = await import("../site/smooth/sculpt/step-build.js");
  const person = make(all[2], { triangles: 6000, rounds: 2 }), { field: F, measure: m } = person, { centre: c, H } = F;
  for (const hair of Object.keys(HAIR)) for (const detail of [0.4, 1]) {
    const meshes = dressHair(F, m, { ...all[2], name: "someone", look: { ...all[2].look, hair } }, { detail }).filter((g) => g.kind === "hair");
    let open = 0, rays = 0;
    // Looking at the head from behind: hair must come before the skin.
    for (const y of [0.05, 0.15, 0.25, 0.35]) for (const x of [-0.2, -0.1, 0, 0.1, 0.2]) {
      const X = c[0] + x * H, Y = c[1] + y * H; let skin = -0.3; while (F.head(X, Y, skin) > 0 && skin < 0.3) skin += 0.001;
      let hair_ = Infinity;
      for (const { positions: P, indices: T } of meshes) for (let t = 0; t < T.length; t += 3) {
        const [a, b, d] = [T[t] * 3, T[t + 1] * 3, T[t + 2] * 3], det = (P[b] - P[a]) * (P[d + 1] - P[a + 1]) - (P[d] - P[a]) * (P[b + 1] - P[a + 1]);
        if (Math.abs(det) < 1e-12) continue;
        const v = ((X - P[a]) * (P[d + 1] - P[a + 1]) - (P[d] - P[a]) * (Y - P[a + 1])) / det, w = ((P[b] - P[a]) * (Y - P[a + 1]) - (X - P[a]) * (P[b + 1] - P[a + 1])) / det;
        if (v >= 0 && w >= 0 && v + w <= 1) hair_ = Math.min(hair_, P[a + 2] + v * (P[b + 2] - P[a + 2]) + w * (P[d + 2] - P[a + 2]));
      }
      rays += 1; if (!(hair_ < skin + 0.001)) open += 1;
    }
    assert.ok(open <= 1, `${hair} ${detail}: ${open} of ${rays} open`);
  }
});

test("a moustache lies between nose and mouth on every man, not only on the one it was drawn for", async () => {
  const { dressHair } = await import("../site/smooth/sculpt/body-hair.js"), { makePerson: make } = await import("../site/smooth/sculpt/body-make.js"), { PEOPLE: all } = await import("../site/smooth/sculpt/body-people.js");
  for (const who of all.filter((p) => p.body.sex === "m")) for (const detail of [0.4, 1]) {
    const person = make(who, { triangles: 6000, rounds: 1 }), { field: F, measure: m } = person, { centre: c, H, marks } = F;
    const beard = dressHair(F, m, { ...who, name: "someone", look: { ...who.look, beard: true } }, { detail }).find((g) => g.kind === "beard"), P = beard.positions, heights = [];
    // What stands before the middle of the mouth. The chin has hair of its own, from 0.035 under the lips on.
    for (let i = 0; i < P.length; i += 3) { const x = Math.abs(P[i] - c[0]) / H, y = (P[i + 1] - c[1]) / H; if (x < marks.mouth.w * 0.5 && P[i + 2] > c[2] + 0.25 * H && y > marks.mouth.y - 0.032) heights.push(y); }
    assert.ok(heights.length > 10, `${who.name} has a moustache`);
    assert.ok(Math.max(...heights) < marks.nose.y + 0.02, `${who.name} ${detail}: into the nose`);
    assert.ok(Math.min(...heights) > marks.mouth.y - 0.012, `${who.name} ${detail}: over the mouth, ${Math.min(...heights).toFixed(3)} ${marks.mouth.y.toFixed(3)}`);
  }
});
