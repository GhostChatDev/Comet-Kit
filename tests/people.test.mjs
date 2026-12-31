// The People page's maker: sliders, swaps, clothes that hide the skin, moves that stand, one file.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { SLIDERS, MOODS, CHOICES, LIVE, readKit, cleanPerson, buildPerson, lookOf } from "../site/person-kit.js";
import { MOVES, STRIKE, rigOf, moveOf, floorShift } from "../site/person-moves.js";
import { LIMITS, carried } from "../site/person-pose.js";
import { personGlb } from "../site/person-glb.js";

const site = new URL("../site/", import.meta.url), bytes = fs.readFileSync(new URL("assets/people/kit.glb", site));
const kit = readKit(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
const read = async (file) => new Uint8Array(fs.readFileSync(new URL(file, site)));
const ends = [{}, ...SLIDERS.flatMap(({ id }) => [{ [id]: -1 }, { [id]: 1 }])];
const mixes = [{ shape: 1, muscle: 1, weight: 1, shoulders: 1 }, { shape: -1, muscle: -1, weight: -1, hips: -1, shoulders: -1 }, { shape: -1, weight: 1, hips: 1, legs: -1 }, { shape: 1, height: 1, legs: 1, muscle: 1 }];
const made = (raw) => buildPerson(kit, raw, { morphs: [] });
const corners = (sliders) => made({ sliders }).meshes.flatMap((m) => [...m.positions]);

test("twelve sliders: each moves the body, and back again is the same body", () => {
  assert.equal(SLIDERS.length, 12);
  const plain = corners({});
  for (const { id } of SLIDERS) {
    for (const v of [-1, 1]) assert.ok(corners({ [id]: v }).reduce((m, x, i) => Math.max(m, Math.abs(x - plain[i])), 0) > 0.001, `${id} ${v}`);
    assert.deepEqual(corners({ [id]: 0 }), plain);
  }
});

test("wild input becomes a sound person", () => {
  const p = cleanPerson({ skin: "green", outfit: "ranger", sliders: { height: 99, legs: "x", nose: NaN }, mood: 7 });
  assert.equal(p.sliders.height, 1); assert.equal(p.sliders.legs, 0); assert.equal(p.sliders.nose, 0); assert.equal(p.skin, "tan"); assert.equal(p.mood, "calm");
  for (const raw of [null, 3, "x", []]) assert.deepEqual(cleanPerson(raw), cleanPerson({}));
});

test("every swap builds a whole person under 20,000 triangles with its pictures", () => {
  for (const outfit of CHOICES.outfit) for (const hair of CHOICES.hair) {
    const got = buildPerson(kit, { outfit, hair }, { morphs: [] });
    assert.ok(got.triangles <= 20000, `${outfit} ${hair}: ${got.triangles}`);
    for (const m of got.meshes) {
      const n = m.positions.length / 3;
      assert.ok(m.positions.every(Number.isFinite) && m.normals.every(Number.isFinite) && m.indices.every((i) => i < n), m.name);
      for (let i = 0; i < n; i += 1) assert.equal(m.weights[i * 4] + m.weights[i * 4 + 1] + m.weights[i * 4 + 2] + m.weights[i * 4 + 3], 255, m.name);
    }
  }
  for (const [id, mat] of [["skin", "head"], ["eyes", "iris"]]) assert.equal(new Set(CHOICES[id].map((v) => JSON.stringify(lookOf(cleanPerson({ [id]: v }), mat)))).size, 3);
  for (const eyes of CHOICES.eyes) for (const hair of CHOICES.hair) for (const outfit of CHOICES.outfit) for (const m of made({ eyes, hair, outfit }).meshes) { const look = lookOf(cleanPerson({ eyes, hair, outfit }), m.mat); for (const k of ["colour", "normal", "orm"]) if (look[k]) assert.ok(fs.existsSync(new URL(look[k], site)), look[k]); }
});

// Does a ray from `o` along `d` meet a triangle within `long` metres?
function meets(cloth, o, d, long) {
  for (const { positions: P, indices: T } of cloth) for (let t = 0; t < T.length; t += 3) {
    const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3;
    if (Math.abs(P[a] - o[0]) > 0.14 || Math.abs(P[a + 1] - o[1]) > 0.14 || Math.abs(P[a + 2] - o[2]) > 0.14) continue;
    const e = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], f = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
    const h = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2];
    if (Math.abs(det) < 1e-12) continue;
    const q = [o[0] - P[a], o[1] - P[a + 1], o[2] - P[a + 2]], u = (q[0] * h[0] + q[1] * h[1] + q[2] * h[2]) / det, r = [q[1] * e[2] - q[2] * e[1], q[2] * e[0] - q[0] * e[2], q[0] * e[1] - q[1] * e[0]];
    const v = (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / det, far = (f[0] * r[0] + f[1] * r[1] + f[2] * r[2]) / det;
    if (u >= -2e-3 && v >= -2e-3 && u + v <= 1 + 2e-3 && far >= 0 && far <= long) return true;
  }
  return false;
}
/** The drawn skin's corners that lie under cloth: ids per skin mesh, those asked or all found. */
function covered(outfit, sliders, only, sink = 0) {
  const meshes = made({ outfit, sliders }).meshes, cloth = meshes.filter((m) => kit.outfits[outfit].includes(m.name));
  const sunk = cloth.map((m) => ({ ...m, positions: m.positions.map((v, i) => v - m.normals[i] * sink) }));
  return meshes.filter((m) => m.mat === "head" || m.mat === "arms").map((m, k) => (only ? only[k] : Array.from({ length: m.positions.length / 3 }, (_, i) => i)).filter((i) => {
    const n = [0, 1, 2].map((c) => m.normals[i * 3 + c]), o = n.map((x, c) => m.positions[i * 3 + c] + x * 0.0003);
    return meets(sunk, o, n, 0.07);
  }));
}
const lost = (all, kept) => all.reduce((s, ids, k) => s + ids.length - kept[k].length, 0);

test("skin under the clothes stays under them, at both ends of every slider and in hard mixes", () => {
  for (const outfit of CHOICES.outfit) {
    const under = covered(outfit, {}), count = under.flat().length;
    assert.ok(count > 20, `something was measured: ${count}`);
    for (const sliders of [...ends, ...mixes]) {
      const through = lost(under, covered(outfit, sliders, under));
      assert.equal(through, 0, `${outfit} ${JSON.stringify(sliders)}: ${through} of ${count} corners`);
    }
    // Hidden skin is drawn 12 mm deeper, so cloth has sunk into the body once it is 32 mm down.
    assert.ok(lost(under, covered(outfit, {}, under, 0.032)) > count * 0.2, "cloth that sinks into the body is caught");
  }
});

test("the floor dots slide on smoothly when the walk starts over", () => {
  const { seconds, stride } = moveOf(rigOf(made({})), "walk"), step = 1 / 600;
  for (let loop = 1; loop <= 6; loop += 1) {
    const moved = floorShift(loop * seconds - step, seconds, stride) - floorShift(loop * seconds + step, seconds, stride);
    const along = ((moved % 0.4) + 0.4) % 0.4; // a whole dot gap looks the same
    assert.ok(Math.abs(along - (2 * step / seconds) * stride) < 1e-9, `loop ${loop}: ${along}`);
  }
});

const bodies = [{}, { legs: 1, height: 1 }, { legs: -1, height: -1, weight: 1 }, { shape: 1, muscle: 1 }];
test("walk: planted feet slide under 2 cm and never sink, loops close, joints do not snap", () => {
  for (const sliders of bodies) {
    const built = buildPerson(kit, { sliders }, { morphs: [] }), rig = rigOf(built);
    for (const name of ["idle", "walk"]) {
      const { frames, stride, seconds } = moveOf(rig, name), n = frames.length - 1;
      for (let b = 0; b < rig.bones.length; b += 1) for (let k = 0; k < 4; k += 1) assert.ok(Math.abs(frames[0].local[b][k] - frames[n].local[b][k]) < 1e-9, `${name} loop`);
      for (const s of ["l", "r"]) {
        const flip = (p) => [s === "l" ? p[0] : -p[0], p[1], p[2]], spots = { heel: [`foot_${s}`, flip(rig.heel)], ball: [`foot_${s}`, flip(rig.ball)] };
        for (const [bone, p] of Object.values(spots)) {
          let from = null, slid = 0;
          for (let i = 0; i <= n; i += 1) {
            const at = carried(rig, frames[i], bone, p);
            assert.ok(at[1] > -0.012, `${name} ${s} ${at[1]} under the floor`);
            // On a treadmill the ground runs back: what is left is sliding.
            const ground = [at[0], at[2] + (stride * i) / n];
            if (at[1] < 0.004) { from ||= ground; slid = Math.max(slid, Math.hypot(ground[0] - from[0], ground[1] - from[1])); } else from = null;
          }
          assert.ok(slid < 0.02, `${name} ${JSON.stringify(sliders)} ${s} slides ${slid}`);
        }
      }
      for (let i = 0; i < n; i += 1) {
        assert.ok(Math.max(...frames[i].stretch) <= 1, "legs reach");
        for (let b = 0; b < rig.bones.length; b += 1) {
          const d = Math.abs(frames[i].local[b].reduce((s, v, k) => s + v * frames[i + 1].local[b][k], 0)), deg = (2 * Math.acos(Math.min(1, d)) * 180) / Math.PI;
          assert.ok(deg / (seconds / n) < 900, `${name} ${rig.bones[b]} turns ${deg} degrees in one frame ${i}`);
        }
      }
    }
  }
});

test("walk: a person's pace, and no joint past its limit", () => {
  const { stride, seconds, frames } = moveOf(rigOf(buildPerson(kit, {}, { morphs: [] })), "walk"), speed = stride / seconds;
  assert.ok(speed > 0.9 && speed < 1.6, `${speed} m/s`);
  for (const f of frames) for (const n of ["shin_l", "shin_r"]) { const q = f.local[kit.bones.indexOf(n)], deg = (2 * Math.acos(Math.min(1, Math.abs(q[3]))) * 180) / Math.PI; assert.ok(deg < LIMITS.knee[1]); }
});

test("strike: warns, then the fist does its way in one step", () => {
  const rig = rigOf(buildPerson(kit, {}, { morphs: [] })), { frames } = moveOf(rig, "strike"), fist = frames.map((f) => f.at[rig.bones.indexOf("hand_r")][2]);
  const hit = STRIKE.ready + 1;
  assert.ok(fist[hit] - fist[STRIKE.ready] > 0.35, `${fist[hit] - fist[STRIKE.ready]}`);
  assert.ok(Math.abs(fist[STRIKE.ready] - fist[STRIKE.ready - 3]) < 0.03, "the wind-up is held");
});

test("the saved file: small, whole, with bones, live sliders, moods and moves, and the same twice", async () => {
  for (const outfit of CHOICES.outfit) for (const hair of CHOICES.hair) {
    const wish = { outfit, hair, sliders: { shape: 0.4, weight: 0.3 } }, a = await personGlb(kit, wish, read), b = await personGlb(kit, wish, read);
    assert.ok(a.triangles <= 20000 && a.glb.length < 3 * 1024 * 1024, `${a.triangles} ${a.glb.length}`);
    assert.ok(Buffer.from(a.glb).equals(Buffer.from(b.glb)), "same person, same bytes");
    const view = new DataView(a.glb.buffer), json = JSON.parse(new TextDecoder().decode(a.glb.subarray(20, 20 + view.getUint32(12, true))));
    assert.equal(view.getUint32(8, true), a.glb.length);
    assert.deepEqual(json.animations.map((x) => x.name), ["idle-loop", "walk-loop", "strike"]);
    assert.equal(json.skins[0].joints.length, kit.bones.length);
    const names = json.meshes.find((m) => m.name === "head").extras.targetNames;
    for (const n of [...LIVE.filter((x) => x !== "muscle"), ...MOODS.slice(1), "blink"]) assert.ok(names.includes(n), n);
  }
});
