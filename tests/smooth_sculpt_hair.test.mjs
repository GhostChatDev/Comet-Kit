// Hair, brows, lashes, beard and collar: real meshes with pictures, inside their budgets.
import test from "node:test";
import assert from "node:assert/strict";
import { measure } from "../site/smooth/sculpt/body-measure.js";
import { makeBodyField } from "../site/smooth/sculpt/body-field.js";
import { PEOPLE } from "../site/smooth/sculpt/body-people.js";
import { dressHair, scalp, hair, beard, collar } from "../site/smooth/sculpt/body-hair.js";
import { browLine } from "../site/smooth/sculpt/hair-brows.js";

const made = new Map();
function dressed(name, detail = 1) {
  const key = name + detail;
  if (!made.has(key)) {
    const who = PEOPLE.find((p) => p.name === name), m = measure(who.body), field = makeBodyField(m, who.face);
    made.set(key, { who, m, field, meshes: dressHair(field, m, who, { detail }) });
  }
  return made.get(key);
}
const names = PEOPLE.map((p) => p.name);
const triangles = (meshes, kinds) => meshes.filter((x) => kinds.includes(x.kind)).reduce((s, x) => s + x.indices.length / 3, 0);

test("every mesh is sound: finite, uv within the picture, unit normals and tangents", () => {
  for (const name of names) for (const mesh of dressed(name).meshes) {
    const n = mesh.positions.length / 3;
    assert.ok(n > 0 && mesh.normals.length === n * 3 && mesh.tangents.length === n * 3 && mesh.uv.length === n * 2, `${name} ${mesh.kind}`);
    assert.ok(mesh.positions.every(Number.isFinite) && mesh.indices.every((i) => i < n));
    assert.ok(mesh.uv.every((v) => v >= -1e-6 && v <= 1 + 1e-6), `${name} ${mesh.kind} uv`);
    for (const list of [mesh.normals, mesh.tangents]) for (let i = 0; i < n * 3; i += 3) assert.ok(Math.abs(Math.hypot(list[i], list[i + 1], list[i + 2]) - 1) < 0.01, `${name} ${mesh.kind}`);
    assert.ok(mesh.alphaTest > 0, "cut out or solid, never sorted blending");
    if (mesh.map) assert.equal(mesh.map.rgba.length, mesh.map.w * mesh.map.h * 4);
    if (mesh.normalMap) assert.equal(mesh.normalMap.rgba.length, mesh.normalMap.w * mesh.normalMap.h * 4);
  }
});

test("who wears what, and no one else", () => {
  for (const name of names) {
    const kinds = new Set(dressed(name).meshes.map((x) => x.kind));
    for (const kind of ["hair", "brow", "cloth"]) assert.ok(kinds.has(kind), `${name} ${kind}`);
    assert.equal(kinds.has("lash"), ["Tamsin", "Ines", "Noor"].includes(name), name);
    assert.equal(kinds.has("beard"), name === "Ozren", name);
  }
});

test("triangle budgets of the close-up and of the game model", () => {
  for (const name of names) {
    const close = dressed(name).meshes, game = dressed(name, 0.4).meshes;
    assert.ok(triangles(close, ["hair"]) <= 30000, `${name} hair ${triangles(close, ["hair"])}`);
    assert.ok(triangles(close, ["beard"]) <= 6500);
    assert.ok(triangles(close, ["cloth"]) <= 4500);
    assert.ok(triangles(game, ["hair", "beard"]) <= 5500, `${name} game ${triangles(game, ["hair", "beard"])}`);
    assert.ok(triangles(game, ["brow", "lash"]) <= 400);
    assert.ok(triangles(game, ["cloth"]) <= 700);
  }
});

test("strand pictures carry fine detail, and hair on locks is cut out at sides and tips", () => {
  const { meshes } = dressed("Noor"), hairs = meshes.filter((x) => x.kind === "hair");
  const cut = hairs.filter((x) => { let gone = 0; for (let i = 3; i < x.map.rgba.length; i += 4) if (x.map.rgba[i] === 0) gone += 1; return gone > x.map.rgba.length / 40; });
  assert.ok(cut.length >= 1);
  // Across the lock neighbouring rows differ: strands, not a flat fill.
  const { w, h, rgba } = hairs[0].map;
  let step = 0;
  for (let y = 1; y < h; y += 1) step += Math.abs(rgba[(y * w + (w >> 1)) * 4] - rgba[((y - 1) * w + (w >> 1)) * 4]);
  assert.ok(step / h > 3, `${step / h}`);
});

test("no hair sinks into the head, and cloth shuts the front of the neck", () => {
  for (const name of names) {
    const { m, field, meshes } = dressed(name);
    for (const mesh of meshes.filter((x) => x.kind === "hair")) for (let i = 0; i < mesh.positions.length; i += 3) {
      assert.ok(field.head(mesh.positions[i], mesh.positions[i + 1], mesh.positions[i + 2]) > -0.008 * m.H, name);
    }
    const front = meshes.filter((x) => x.kind === "cloth").flatMap((x) => {
      const list = [];
      for (let i = 0; i < x.positions.length; i += 3) if (x.positions[i + 2] > 0) list.push([x.positions[i], x.positions[i + 1]]);
      return list;
    });
    for (let d = 0.012; d < 0.07; d += 0.008) for (const x of [-0.02, 0, 0.02]) {
      const y = m.y.neck - d;
      assert.ok(front.some((p) => Math.hypot(p[0] - x, p[1] - y) < 0.014), `${name} bare at ${x} ${d}`);
    }
  }
});

test("scalp says where hair grows in the skin: a fade at the temple, stubble, beard root", () => {
  const at = (name, x, y, z) => {
    const { field, who } = dressed(name), { centre: c, H } = field;
    return scalp(field, who)(c[0] + x * H, c[1] + y * H, c[2] + z * H);
  };
  const onHead = (name, az, el) => {
    const { field } = dressed(name), { centre: c, H } = field, a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
    const d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
    let t = 0.1;
    while (field.head(c[0] + d[0] * t * H, c[1] + (0.06 + d[1] * t) * H, c[2] + (d[2] * t - 0.06) * H) < 0) t += 0.004;
    return at(name, d[0] * t, 0.06 + d[1] * t, d[2] * t - 0.06).cover;
  };
  assert.ok(onHead("Bram", 0, 60) > 0.8, "crown");
  assert.ok(onHead("Bram", 0, 15) < 0.05, "brow");
  const low = onHead("Bram", 75, 6), high = onHead("Bram", 75, 34);
  assert.ok(low > 0.02 && low < high, `${low} ${high}`);
  assert.equal(at("Tamsin", 0, -0.45, 0.3).cover, 0);
  assert.ok(at("Ozren", 0.05, -0.47, 0.3).cover > 0.5);
  assert.ok(at("Bram", 0.1, -0.4, 0.3).cover > 0.2);
});

test("the brow ends further out and lower than it began", () => {
  const { field } = dressed("Tamsin"), inner = browLine(field.marks, 0), top = browLine(field.marks, 0.6), end = browLine(field.marks, 1);
  assert.ok(Math.abs(end.x - 0.262) < 0.002);
  assert.ok(top.y > inner.y && end.y < inner.y);
});

test("the same person comes out the same, and the old plain hair is still there", () => {
  const { m, field, meshes, who } = dressed("Ines", 0.4);
  const again = dressHair(field, m, who, { detail: 0.4 });
  assert.deepEqual(again.map((x) => x.positions), meshes.map((x) => x.positions));
  assert.ok(hair(field).indices.length > 0 && beard(field).indices.length > 0 && collar(m, field).indices.length > 0);
});

test("each face is wound to be seen from the side its normals point to", () => {
  for (const name of names) for (const mesh of dressed(name).meshes) {
    let wrong = 0;
    const P = mesh.positions, N = mesh.normals, I = mesh.indices;
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
      const u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
      const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (face[0] * (N[a] + N[b] + N[c]) + face[1] * (N[a + 1] + N[b + 1] + N[c + 1]) + face[2] * (N[a + 2] + N[b + 2] + N[c + 2]) < -1e-12) wrong += 1;
    }
    assert.equal(wrong, 0, `${name} ${mesh.kind}`);
  }
});

test("normal pictures sit the glTF way up, and shade, roughness and metal come with them", () => {
  for (const name of names) for (const mesh of dressed(name).meshes.filter((x) => x.normalMap)) {
    assert.equal(mesh.roughMap.rgba.length, mesh.roughMap.w * mesh.roughMap.h * 4, `${name} ${mesh.kind}`);
    const P = mesh.positions, N = mesh.normals, T = mesh.tangents, U = mesh.uv, I = mesh.indices;
    let right = 0, wrong = 0;
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
      const du1 = U[b * 2] - U[a * 2], dv1 = U[b * 2 + 1] - U[a * 2 + 1], du2 = U[c * 2] - U[a * 2], dv2 = U[c * 2 + 1] - U[a * 2 + 1], det = du1 * dv2 - du2 * dv1;
      if (Math.abs(det) < 1e-12) continue;
      const pv = [0, 1, 2].map((k) => ((P[c * 3 + k] - P[a * 3 + k]) * du1 - (P[b * 3 + k] - P[a * 3 + k]) * du2) / det);
      const n = [N[a * 3], N[a * 3 + 1], N[a * 3 + 2]], tan = [T[a * 3], T[a * 3 + 1], T[a * 3 + 2]];
      const second = [n[1] * tan[2] - n[2] * tan[1], n[2] * tan[0] - n[0] * tan[2], n[0] * tan[1] - n[1] * tan[0]];
      if (second[0] * pv[0] + second[1] * pv[1] + second[2] * pv[2] < 0) right += 1; else wrong += 1;
    }
    assert.ok(right > wrong * 8, `${name} ${mesh.kind} ${right} ${wrong}`);
  }
});
