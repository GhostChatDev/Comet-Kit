// The People page's maker: sliders, swaps, clothes that hide the skin, moves that stand, one file.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { SLIDERS, MOODS, CHOICES, LIVE, readKit, cleanPerson, shapeNet, placePiece, piecesOf, buildPerson, lookOf } from "../site/person-kit.js";
import { MOVES, STRIKE, rigOf, moveOf } from "../site/person-moves.js";
import { LIMITS, carried } from "../site/person-pose.js";
import { personGlb } from "../site/person-glb.js";

const site = new URL("../site/", import.meta.url), bytes = fs.readFileSync(new URL("assets/people/kit.glb", site));
const kit = readKit(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
const read = async (file) => new Uint8Array(fs.readFileSync(new URL(file, site)));
const ends = [{}, ...SLIDERS.flatMap(({ id }) => [{ [id]: -1 }, { [id]: 1 }])];
const mixes = [{ shape: 1, muscle: 1, weight: 1, shoulders: 1 }, { shape: -1, muscle: -1, weight: -1, hips: -1, shoulders: -1 }, { shape: -1, weight: 1, hips: 1, legs: -1 }, { shape: 1, height: 1, legs: 1, muscle: 1 }];

test("twelve sliders: each moves the body, and back again is the same body", () => {
  assert.equal(SLIDERS.length, 12);
  const plain = shapeNet(kit).positions;
  for (const { id } of SLIDERS) {
    const far = (v) => shapeNet(kit, { [id]: v }).positions.reduce((m, x, i) => Math.max(m, Math.abs(x - plain[i])), 0);
    assert.ok(far(1) > 0.0015 && far(-1) > 0.0015, `${id} moves ${far(1)} m`);
    assert.equal(far(0), 0);
  }
});

test("wild input becomes a sound person", () => {
  const p = cleanPerson({ skin: "green", outfit: "ranger", sliders: { height: 99, legs: "x", nose: NaN }, mood: 7 });
  assert.equal(p.sliders.height, 1); assert.equal(p.sliders.legs, 0); assert.equal(p.sliders.nose, 0); assert.equal(p.skin, "tan"); assert.equal(p.mood, "calm");
  for (const raw of [null, 3, "x", []]) assert.deepEqual(cleanPerson(raw), cleanPerson({}));
});

test("every choice builds, whole and inside 20,000 triangles", () => {
  for (const outfit of CHOICES.outfit) for (const hair of CHOICES.hair) {
    const got = buildPerson(kit, { outfit, hair }, { morphs: [] });
    assert.ok(got.triangles <= 20000, `${outfit} ${hair}: ${got.triangles}`);
    for (const m of got.meshes) {
      const n = m.positions.length / 3;
      assert.ok(m.positions.every(Number.isFinite) && m.normals.every(Number.isFinite) && m.indices.every((i) => i < n), m.name);
      for (let i = 0; i < n; i += 1) assert.equal(m.weights[i * 4] + m.weights[i * 4 + 1] + m.weights[i * 4 + 2] + m.weights[i * 4 + 3], 255, m.name);
    }
  }
  for (const [id, list] of [["skin", "head"], ["eyes", "eyes"]]) assert.equal(new Set(CHOICES[id].map((v) => lookOf(cleanPerson({ [id]: v }), list).colour)).size, 3);
  for (const skin of CHOICES.skin) for (const outfit of CHOICES.outfit) for (const m of buildPerson(kit, { skin, outfit }, { morphs: [] }).meshes) { const look = lookOf(cleanPerson({ skin, outfit }), m.mat); for (const k of ["colour", "normal", "orm"]) if (look[k]) assert.ok(fs.existsSync(new URL(look[k], site)), look[k]); }
});

// A ray against triangles sorted into cubes: the first cloth met on the way out, in metres.
function grid(P, T, cell = 0.03) {
  const map = new Map(), at = (v) => Math.floor(v / cell);
  for (let i = 0; i < T.length; i += 3) {
    const c = [0, 1, 2].map((k) => [T[i], T[i + 1], T[i + 2]].map((v) => P[v * 3 + k])), lo = c.map((l) => at(Math.min(...l))), hi = c.map((l) => at(Math.max(...l)));
    for (let x = lo[0]; x <= hi[0]; x += 1) for (let y = lo[1]; y <= hi[1]; y += 1) for (let z = lo[2]; z <= hi[2]; z += 1) { const id = `${x},${y},${z}`; if (!map.has(id)) map.set(id, []); map.get(id).push(i); }
  }
  const hit = (o, d, long) => {
    const tried = new Set();
    for (let s = 0; s <= long; s += cell / 12) for (const i of map.get([0, 1, 2].map((k) => at(o[k] + d[k] * s)).join()) || []) {
      if (tried.has(i)) continue;
      tried.add(i);
      const [a, b, c] = [T[i], T[i + 1], T[i + 2]].map((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]), e = b.map((v, k) => v - a[k]), f = c.map((v, k) => v - a[k]);
      const h = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2];
      if (Math.abs(det) < 1e-12) continue;
      const q = o.map((v, k) => v - a[k]), u = (q[0] * h[0] + q[1] * h[1] + q[2] * h[2]) / det, r = [q[1] * e[2] - q[2] * e[1], q[2] * e[0] - q[0] * e[2], q[0] * e[1] - q[1] * e[0]], v = (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / det, t = (f[0] * r[0] + f[1] * r[1] + f[2] * r[2]) / det;
      if (u >= -2e-3 && v >= -2e-3 && u + v <= 1 + 2e-3 && t >= 0 && t <= long) return true;
    }
    return false;
  };
  return hit;
}

/** Drawn skin that a piece of cloth covers must lie under it, not through it. */
function poking(outfit, sliders) {
  const net = shapeNet(kit, sliders), person = cleanPerson({ outfit }), Q = kit.quads;
  let through = 0, looked = 0;
  // Which net faces are skin that is drawn, and which corners carry cloth right on them.
  const worn = kit.outfits[outfit].pieces.filter((p) => p.ids), over = new Map();
  for (const p of worn) for (let i = 0; i < p.ids.length; i += 1) over.set(p.ids[i], Math.max(over.get(p.ids[i]) ?? -1, p.off[i]));
  const list = piecesOf(kit, person).filter((p) => p.name === "head" || p.name === "arms");
  const tris = [], P = [];
  for (const p of kit.outfits[outfit].pieces) { const at = placePiece(kit, p, net), first = P.length / 3; for (const v of at) P.push(v); for (const t of p.tris) tris.push(t + first); }
  const hit = grid(P, tris);
  for (const s of list) for (const t of s.tris) {
    const v = s.ids[t];
    if (!over.has(v)) continue;
    // Cloth on this corner: from a finger's breadth out, straight in, the cloth has to come before the skin.
    const n = [0, 1, 2].map((k) => net.calm[v * 3 + k]), o = n.map((x, k) => net.positions[v * 3 + k] + x * 0.0003);
    looked += 1;
    if (over.get(v) > 0.001 && !hit(o, n, 0.08)) through += 1;
  }
  // Under the cloth itself every piece keeps outside the body it lies on.
  let under = 0;
  for (const p of worn) for (let i = 0; i < p.ids.length; i += 1) if (p.off[i] < -0.0045) under += 1;
  void Q;
  return { through, looked, under };
}

test("no skin comes through the clothes, at both ends of every slider and in hard mixes", () => {
  for (const outfit of CHOICES.outfit) for (const sliders of [...ends, ...mixes]) {
    const { through, looked, under } = poking(outfit, sliders);
    assert.ok(looked > 20, "something was measured");
    assert.equal(through + under, 0, `${outfit} ${JSON.stringify(sliders)}: ${through} of ${looked} corners`);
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
