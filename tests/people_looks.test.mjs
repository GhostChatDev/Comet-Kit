// Her body keeps its surface detail, the ponytail hangs on its own two bones, no hair hides an eye.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CHOICES, SLIDERS, readKit, buildPerson, lookOf, cleanPerson } from "../site/person-kit.js";
import { hoodEdge, below } from "./hood_measure.mjs";

const site = new URL("../site/", import.meta.url), b = fs.readFileSync(new URL("assets/people/kit.glb", site));
const kit = readKit(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));

test("skin and every piece of clothing keep their surface-detail pictures", () => {
  for (const [outfit, mat] of CHOICES.outfit.flatMap((o) => ["head", "arms", ...kit.outfits[o]].map((m) => [o, m]))) {
    const { normal } = lookOf(cleanPerson({ outfit }), mat);
    assert.ok(normal && fs.existsSync(new URL(normal, site)), mat);
  }
});

test("the ponytail hangs on the two tail bones, one below the other", () => {
  const got = buildPerson(kit, { hair: "tail" }, { morphs: [] }), hair = got.meshes.find((m) => m.mat === "hair-tail");
  const one = got.bones.indexOf("tail1"), two = got.bones.indexOf("tail2");
  for (const bone of [one, two]) assert.ok(hair.joints.filter((j, i) => j === bone && hair.weights[i] > 128).length > 100, got.bones[bone]);
  assert.ok(got.joints[two][1] < got.joints[one][1] - 0.05, "the second bone is lower");
});

test("every hair leaves both eyes free, seen from the front", () => {
  for (const hair of CHOICES.hair) for (const sliders of [{}, { head: 1, eyes: 1 }, { head: -1, eyes: -1 }, { shape: 1 }, { shape: -1 }]) {
    const { meshes } = buildPerson(kit, { hair, sliders }, { morphs: [] }), iris = meshes.find((m) => m.mat === "iris").positions, { positions: P, indices: T } = meshes.find((m) => m.mat.startsWith("hair"));
    let seen = 0;
    for (let i = 0; i < iris.length; i += 3) {
      const [x, y, z] = iris.slice(i, i + 3);
      for (let t = 0; t < T.length; t += 3) {
        const [a, b, c] = [T[t] * 3, T[t + 1] * 3, T[t + 2] * 3];
        // The hair face as it is seen from the front: is this point of the eye inside it, and behind it?
        const side = (p, q) => (P[q] - P[p]) * (y - P[p + 1]) - (P[q + 1] - P[p + 1]) * (x - P[p]), s = [side(a, b), side(b, c), side(c, a)];
        if (s.every((v) => v > 0) || s.every((v) => v < 0)) assert.ok(Math.max(P[a + 2], P[b + 2], P[c + 2]) < z, `${hair} ${JSON.stringify(sliders)}: hair before the eye at ${[x, y, z].map((v) => v.toFixed(3))}`);
      }
      seen += 1;
    }
    assert.ok(seen > 50, "the eyes were looked at");
  }
});

test("the lips lie closed: no groove deeper than 3 mm in the middle of the mouth", () => {
  for (const outfit of CHOICES.outfit) for (const sliders of [{}, { mouth: -1 }, { mouth: 1 }, { jaw: -1 }, { jaw: 1 }, { weight: -1 }, { weight: 1 }]) {
    const { positions: P, indices: T } = buildPerson(kit, { outfit, sliders }, { morphs: [] }).meshes.find((m) => m.mat === "head");
    // How far forward the skin is, seen straight from the front.
    const near = [];
    for (let t = 0; t < T.length; t += 3) { const a = T[t] * 3; if (Math.abs(P[a]) < 0.03 && Math.abs(P[a + 1] - 1.424) < 0.03) near.push([a, T[t + 1] * 3, T[t + 2] * 3]); }
    const front = (x, y) => near.reduce((most, [a, b, c]) => {
      const [bx, by, cx, cy, px, py] = [P[b] - P[a], P[b + 1] - P[a + 1], P[c] - P[a], P[c + 1] - P[a + 1], x - P[a], y - P[a + 1]], d = bx * cy - cx * by, u = (px * cy - cx * py) / d, v = (bx * py - px * by) / d;
      return d && u >= 0 && v >= 0 && u + v <= 1 ? Math.max(most, P[a + 2] + u * (P[b + 2] - P[a + 2]) + v * (P[c + 2] - P[a + 2])) : most;
    }, -1);
    for (const x of [-0.0074, -0.0049, -0.0024, 0.0001, 0.0026, 0.0051, 0.0076]) {
      const line = Array.from({ length: 121 }, (_, k) => front(x, 1.412 + k * 0.0002));
      const deep = Math.max(...line.map((z, k) => (k && k < 120 ? Math.min(Math.max(...line.slice(0, k)), Math.max(...line.slice(k + 1))) - z : 0)));
      assert.ok(deep > -1 && line.every((z) => z > 0) && deep < 0.003, `${outfit} ${JSON.stringify(sliders)}: ${(deep * 1000).toFixed(1)} mm deep at ${x}`);
    }
  }
});

test("the hood's edge lies in the sweater at every slider: one cannot look in under it", () => {
  const edge = hoodEdge(kit.parts.hoodie), sets = [{}, ...SLIDERS.flatMap(({ id }) => [{ [id]: -1 }, { [id]: 1 }]), { shape: 1, muscle: 1, weight: 1, shoulders: 1 }, { shape: -1, muscle: -1, weight: -1, hips: -1, shoulders: -1 }];
  for (const sliders of sets) {
    const { meshes } = buildPerson(kit, { outfit: "courier", sliders }, { morphs: [] });
    const as = (name, uv) => { const m = meshes.find((x) => x.name === name); return { pos: m.positions, nor: m.normals, uv: uv || m.uv, tris: m.indices }; };
    const sweater = as("hoodie"), cowl = as("scarf-courier", new Float32Array(4000));
    let seen = 0;
    for (const i of edge) {
      const p = [0, 1, 2].map((k) => sweater.pos[i * 3 + k]);
      if (below(cowl, p).off < 0.002) continue; // the scarf covers it
      seen += 1;
      const { off } = below(sweater, p);
      assert.ok(off < 0.001, `${JSON.stringify(sliders)}: ${(off * 1000).toFixed(1)} mm off at ${p.map((v) => v.toFixed(3))}`);
    }
    assert.ok(seen > 15, `${seen} corners were looked at`);
  }
});

test("every slider moves the body at least 1.5 mm, both ways", () => {
  const corners = (sliders) => buildPerson(kit, { sliders }, { morphs: [] }).meshes.flatMap((m) => [...m.positions]);
  const plain = corners({});
  for (const { id } of SLIDERS) for (const v of [-1, 1]) {
    const far = corners({ [id]: v }).reduce((m, x, i) => Math.max(m, Math.abs(x - plain[i])), 0);
    assert.ok(far > 0.0015, `${id} ${v} moves ${far} m`);
  }
});
