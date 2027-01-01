// The person of the People page is always a dressed adult: seen from eight sides, at both ends of
// every slider, no skin of the trunk is seen through or in front of the clothes.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CHOICES, SLIDERS, readKit, buildPerson } from "../site/person-kit.js";

const b = fs.readFileSync(process.env.KIT || new URL("../site/assets/people/kit.glb", import.meta.url));
const kit = readKit(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), CELL = 0.012;
const mixes = [{ shape: 1, muscle: 1, weight: 1, shoulders: 1 }, { shape: -1, muscle: -1, weight: -1, hips: -1, shoulders: -1 }, { shape: -1, weight: 1, hips: 1, shoulders: 1 }];

/** Skin corners below the neckline that are nearer to the eye than any cloth, looking along angle t. */
function bare(meshes, t, neckline) {
  const side = [Math.cos(t), -Math.sin(t)], deep = [Math.sin(t), Math.cos(t)];
  const seen = (P, i) => [P[i * 3] * side[0] + P[i * 3 + 2] * side[1], P[i * 3 + 1], P[i * 3] * deep[0] + P[i * 3 + 2] * deep[1]];
  const cells = new Map(), faces = [];
  for (const { positions: P, indices: T } of meshes.filter((m) => !["head", "arms", "eyes", "iris", "brow", "lash"].includes(m.mat) && !m.mat.startsWith("hair"))) for (let k = 0; k < T.length; k += 3) {
    const f = [0, 1, 2].map((n) => seen(P, T[k + n])), id = faces.push(f) - 1, [u, v] = [0, 1].map((c) => f.map((p) => p[c]));
    for (let x = Math.floor(Math.min(...u) / CELL); x <= Math.max(...u) / CELL; x += 1) for (let y = Math.floor(Math.min(...v) / CELL); y <= Math.max(...v) / CELL; y += 1) { const key = `${x},${y}`; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(id); }
  }
  const { positions: P, indices: T, normals: N } = meshes.find((m) => m.mat === "head"), found = [];
  for (const i of new Set(T)) {
    const [x, y, z] = seen(P, i);
    if (y > neckline || N[i * 3] * deep[0] + N[i * 3 + 2] * deep[1] < 0.1) continue;
    const hidden = (cells.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) || []).some((id) => {
      const [p, q, r] = faces[id], d = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]), u = ((x - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (y - p[1])) / d, v = ((q[0] - p[0]) * (y - p[1]) - (x - p[0]) * (q[1] - p[1])) / d;
      return u >= -1e-3 && v >= -1e-3 && u + v <= 1.001 && p[2] + u * (q[2] - p[2]) + v * (r[2] - p[2]) > z - 0.0005;
    });
    if (!hidden) found.push([P[i * 3], y, P[i * 3 + 2]].map((v) => v.toFixed(3)).join(" "));
  }
  return found;
}

test("always dressed: no skin of the trunk is seen from any side, at any slider", () => {
  for (const outfit of CHOICES.outfit) for (const sliders of [{}, ...SLIDERS.filter((s) => !s.face).flatMap(({ id }) => [{ [id]: -1 }, { [id]: 1 }]), ...mixes]) {
    const { meshes, joints, bones } = buildPerson(kit, { outfit, sliders }, { morphs: [] }), neckline = joints[bones.indexOf("neck")][1] - 0.02;
    assert.ok(meshes.length > 8);
    for (let k = 0; k < 8; k += 1) { const found = bare(meshes, (k / 8) * 2 * Math.PI, neckline); assert.equal(found.length, 0, `${outfit} ${JSON.stringify(sliders)} from ${k * 45} degrees: ${found.length} corners, at ${found.slice(0, 3).join(" | ")}`); }
  }
});
