// How the People page's person stands: feet under the hips, the weight on one leg that is nearly
// straight, and no hand in the hips or the clothes, whatever the sliders and the outfit.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CHOICES, readKit, buildPerson } from "../site/person-kit.js";
import { carried } from "../site/person-pose.js";

const { rigOf, moveOf } = await import(process.env.MOVES || "../site/person-moves.js");
const b = fs.readFileSync(new URL("../site/assets/people/kit.glb", import.meta.url)), kit = readKit(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
const bodies = [{}, { weight: 1, hips: 1, shoulders: -1 }, { weight: -1, hips: -1, shoulders: 1 }, { legs: 1, height: 1 }, { legs: -1, height: -1, weight: 1 }, { shape: 1, muscle: 1 }];

test("she stands with her feet under her hips, on one nearly straight leg", () => {
  for (const sliders of bodies) {
    const rig = rigOf(buildPerson(kit, { sliders }, { morphs: [] })), hip = rig.at("thigh_l")[0];
    for (const f of moveOf(rig, "idle").frames) {
      const at = (n) => f.at[rig.bones.indexOf(n)], way = (a, c) => { const d = at(c).map((v, k) => v - at(a)[k]), l = Math.hypot(...d); return d.map((v) => v / l); };
      const apart = at("foot_l")[0] - at("foot_r")[0], thigh = way("thigh_l", "shin_l"), shin = way("shin_l", "foot_l"), knee = (Math.acos(Math.min(1, thigh.reduce((s, v, k) => s + v * shin[k], 0))) * 180) / Math.PI;
      assert.ok(apart > hip * 1.5 && apart < hip * 2.3, `${JSON.stringify(sliders)}: feet ${(apart * 100).toFixed(0)} cm apart, hips ${(hip * 200).toFixed(0)} cm`);
      assert.ok(knee > 1 && knee < 15, `${JSON.stringify(sliders)}: the knee that bears her is bent ${knee.toFixed(0)} degrees`);
    }
  }
});

/** The corners of a mesh in a pose. */
function posed(rig, f, m, keep) {
  const out = [];
  for (let i = 0; i < m.positions.length / 3; i += 1) {
    const p = [0, 1, 2].map((k) => m.positions[i * 3 + k]), sum = [0, 0, 0];
    for (let k = 0; k < 4; k += 1) { const w = m.weights[i * 4 + k] / 255; if (w) carried(rig, f, rig.bones[m.joints[i * 4 + k]], p).forEach((v, c) => { sum[c] += v * w; }); }
    out.push(sum);
  }
  return keep ? out.filter((_, i) => keep(i)) : out;
}
test("no hand sinks into her hips or clothes, standing or walking", () => {
  for (const outfit of CHOICES.outfit) for (const sliders of bodies) {
    const built = buildPerson(kit, { outfit, sliders }, { morphs: [] }), rig = rigOf(built), arm = new Set(rig.bones.map((n, i) => (/upperarm|forearm|hand|thumb|index|middle|ring|little/.test(n) ? i : -1)));
    for (const [name, share] of [["idle", 0], ["idle", 0.5], ["walk", 0], ["walk", 0.25], ["walk", 0.75]]) {
      const { frames } = moveOf(rig, name), f = frames[Math.round(share * (frames.length - 1))], skin = built.meshes.find((m) => m.mat === "arms"), hands = posed(rig, f, skin, (i) => /hand|index|middle|ring|little/.test(rig.bones[skin.joints[i * 4]]) && skin.weights[i * 4] > 150);
      let deep = 0, at = null;
      for (const m of built.meshes.filter((x) => ["hoodie", "jacket", "tshirt", "jeans"].includes(x.mat))) {
        const P = posed(rig, f, m);
        for (let t = 0; t < m.indices.length; t += 3) {
          const ids = [0, 1, 2].map((k) => m.indices[t + k]);
          if (ids.some((i) => arm.has(m.joints[i * 4]))) continue;
          const [a, c, d] = ids.map((i) => P[i]), e = [c[1] - a[1], c[2] - a[2]], g = [d[1] - a[1], d[2] - a[2]], det = e[0] * g[1] - g[0] * e[1];
          if (Math.abs(det) < 1e-10) continue;
          // From a point of the hand straight outwards: cloth out there means that the hand is inside it.
          for (const h of hands) {
            const q = [h[1] - a[1], h[2] - a[2]], u = (q[0] * g[1] - g[0] * q[1]) / det, v = (e[0] * q[1] - q[0] * e[1]) / det;
            if (u < 0 || v < 0 || u + v > 1) continue;
            const x = a[0] + u * (c[0] - a[0]) + v * (d[0] - a[0]), inside = (x - h[0]) * Math.sign(h[0]);
            if (inside > deep && inside < 0.12) { deep = inside; at = h; }
          }
        }
      }
      assert.ok(deep < 0.015, `${outfit} ${JSON.stringify(sliders)} ${name} ${share}: ${(deep * 1000).toFixed(0)} mm deep at ${at?.map((v) => v.toFixed(2))}`);
    }
  }
});
