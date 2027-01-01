// The shared bones: one skeleton for every body, chains for cloth that swings, four moves, and the measures that hold them.
import test from "node:test";
import assert from "node:assert/strict";
import { MAN } from "../site/facet/hero.js";
import { WOMAN } from "../site/facet/heroine-body.js";
import { BROAD, STURDY } from "../site/facet/medieval-kit.js";
import { bonesOf } from "../site/facet/hero.js";
import { skeleton, skirtChains } from "../bones/skeleton.mjs";
import { MOVES, movesFor } from "../bones/moves.mjs";
import { measure, worldAt } from "../bones/check.mjs";
import { spin } from "../site/smooth/sculpt/person-moves.js";

const BODIES = { man: MAN, woman: WOMAN, sturdy: STURDY, broad: BROAD };
/** An open coat from the belt to under the knee, wider at the hem. */
const coat = ({ spine: Y, joints: J }) => skirtChains({ name: "coat", angles: [-130, -90, -50, 50, 90, 130, 180], heights: [Y.hips + 0.06, Y.hips - 0.1, J.knee[1] + 0.16, J.knee[1]], at: (a, y) => { const k = (Y.hips + 0.06 - y) * 0.2, w = J.hip[0] + 0.11 + k, d = 0.15 + k * 0.5; return [Math.sin(a) * w, y, Math.cos(a) * d]; } });

test("the skeleton is the one our people have, with cloth chains added behind it", () => {
  const own = bonesOf(MAN), all = skeleton(MAN, { chains: coat(MAN) });
  assert.deepEqual(all.slice(0, 37), own, "the 37 bones stay as they are, in their order");
  assert.equal(all.length, 37 + 7 * 3); assert.equal(new Set(all.map((b) => b.name)).size, all.length);
  for (const b of all.slice(37)) assert.ok(all.some((p) => p.name === b.parent), `${b.name} hangs on ${b.parent}`);
});

for (const [name, frame] of Object.entries(BODIES)) test(`${name}: stand, walk, strike and hit are sound`, () => {
  const chains = coat(frame), bones = skeleton(frame, { chains }), moves = movesFor(frame, { bones, chains });
  assert.deepEqual(moves.map((m) => m.name), ["stand-loop", "walk-loop", "strike", "hit"]);
  for (const move of moves) {
    const got = measure(move, bones, frame, { chains }), say = `${name} ${move.name}: ${JSON.stringify(got)}`;
    assert.ok(move.tracks.every((t) => t.values.length === move.times.length * (t.path === "rotation" ? 4 : 3) && t.values.every(Number.isFinite)), say);
    assert.ok(got.below < 0.012, `goes into the ground. ${say}`); assert.ok(got.floats < 0.012, `floats. ${say}`);
    assert.ok(got.seam < 0.012, `end and start do not meet. ${say}`);
    assert.ok(got.jump < 34, `a bone jumps, degrees in a picture. ${say}`);
    assert.ok(got.stretch < 1e-4, `cloth bones keep their length. ${say}`);
    assert.ok(got.inLegs < 0.02, `the legs come through the cloth. ${say}`);
  }
  assert.ok(measure(moves[1], bones, frame, { chains }).slide < 0.03, "the standing foot does not slide");
});

test("after a blow and after a hit he stands as before", () => {
  const bones = skeleton(MAN), [stand, , strike, hit] = movesFor(MAN, { bones }), start = worldAt(bones, stand, 0);
  for (const move of [strike, hit]) for (const k of [0, move.times.length - 1]) { const w = worldAt(bones, move, k); for (const [bone, { at }] of start) assert.ok(Math.hypot(...at.map((v, i) => v - w.get(bone).at[i])) < 0.012, `${move.name} ${k}: ${bone}`); }
});

test("a strike goes forward, a hit throws him back", () => {
  const bones = skeleton(MAN), [, , strike, hit] = movesFor(MAN, { bones }), far = (move, bone, k) => Math.max(...move.times.map((_, i) => k * (worldAt(bones, move, i).get(bone).at[2] - worldAt(bones, move, 0).get(bone).at[2])));
  assert.ok(far(strike, "hand_r", 1) > 0.35, "the fist reaches out"); assert.ok(far(hit, "head", -1) > 0.1, "the head goes back"); assert.ok(far(hit, "head", -1) < 0.5);
});

test("cloth has weight: it swings in the walk, lags behind a blow, and comes to rest", () => {
  const chains = coat(MAN), bones = skeleton(MAN, { chains }), [stand, walk, strike] = movesFor(MAN, { bones, chains }), tip = (move, i, own) => { const w = worldAt(bones, move, i), b = bones.find((x) => x.name === own), h = w.get("hips").at; return w.get(own).at.map((v, k) => v - h[k] - b.at[k] + bones[0].at[k]); };
  const range = (move, own) => { const z = move.times.map((_, i) => tip(move, i, own)[2]); return Math.max(...z) - Math.min(...z); };
  for (const side of ["coat_130_3", "coat_r130_3"]) assert.ok(range(walk, side) > 0.05 && range(walk, side) < 0.3, `walk ${side} ${range(walk, side)}`); assert.ok(range(stand, "coat_180_3") < 0.02, `stand ${range(stand, "coat_180_3")}`); assert.ok(range(strike, "coat_180_3") > 0.02);
});

test("legs in wide trousers push the cloth in a step, but never puff it up in the stand", () => {
  const chains = coat(MAN), bones = skeleton(MAN, { chains }), wide = { thigh: 0.2, knee: 0.2, shin: 0.16 }, [stand, walk] = movesFor(MAN, { bones, chains, radius: wide }), thin = movesFor(MAN, { bones, chains })[1];
  const out = (move, i) => { const w = worldAt(bones, move, i), h = w.get("hips").at; return Math.max(...chains.map((c) => { const p = w.get(`${c.name}_3`).at; return Math.hypot(p[0] - h[0], p[2] - h[2]); })); }, rest = Math.max(...chains.map((c) => Math.hypot(c.points[2][0], c.points[2][2])));
  assert.ok(out(stand, 0) < rest + 0.03, `${out(stand, 0)} against ${rest}`);
  const most = (move) => Math.max(...move.times.map((_, i) => out(move, i))); assert.ok(most(walk) > most(thin) + 0.01, `${most(walk)} against ${most(thin)}`);
});

test("a flat cloth in front goes forward over a thigh, and keeps its width", () => {
  const { spine: Y, joints: J } = MAN, front = (way) => skirtChains({ name: "front", angles: [-28, 0, 28], heights: [Y.hips + 0.06, Y.hips - 0.1, J.knee[1] + 0.16, J.knee[1] + 0.08], at: (a, y) => [Math.sin(a) * 0.17, y, Math.cos(a) * 0.17], carried: 0.85, way }), wide = { thigh: 0.19, knee: 0.21, shin: 0.19 };
  const width = (way) => { const chains = front(way), bones = skeleton(MAN, { chains }), moves = movesFor(MAN, { bones, chains, radius: wide }); return moves.map((m) => m.times.map((_, i) => { const w = worldAt(bones, m, i), [a, b] = ["front_r28_3", "front_28_3"].map((n) => w.get(n).at); return Math.hypot(...a.map((v, k) => v - b[k])); })).flat(); };
  const rest = 2 * Math.sin((28 * Math.PI) / 180) * 0.17, got = width([0, 0, 1]);
  assert.ok(Math.min(...got) > rest * 0.8 && Math.max(...got) < rest * 1.25, `${Math.min(...got)} to ${Math.max(...got)}, at rest ${rest}`);
});

test("a firm edge of an open coat falls in a calm line where a thigh pushes it", () => {
  const { spine: Y, joints: J } = MAN, bend = (firm) => {
    const chains = skirtChains({ name: "coat", angles: [-45, 45], heights: [Y.hips + 0.06, Y.hips - 0.1, J.knee[1] + 0.16, J.knee[1]], at: (a, y) => [Math.sin(a) * 0.22, y, Math.cos(a) * 0.2], carried: 0.85, firm }), bones = skeleton(MAN, { chains }), walk = movesFor(MAN, { bones, chains, radius: { thigh: 0.19, knee: 0.21, shin: 0.19 } })[1];
    return Math.max(...walk.times.flatMap((_, i) => { const w = worldAt(bones, walk, i); return ["coat_45", "coat_r45"].map((n) => { const q = w.get(`${n}_3`).q; const up = w.get(`${n}_2`).q; return (2 * Math.acos(Math.min(1, Math.abs(q.reduce((s, v, k) => s + v * up[k], 0)))) * 180) / Math.PI; }); }));
  };
  const loose = bend(0), firm = bend(0.1); assert.ok(firm < 30 && firm < loose * 0.7, `${firm} against ${loose}`);
});

test("a band over the coat lies on it in every move, and swings by itself", () => {
  const over = coat(MAN), Y = MAN.spine, at = (a, y) => { const k = (Y.hips + 0.06 - y) * 0.2, w = MAN.joints.hip[0] + 0.116 + k, d = 0.156 + k * 0.5; return [Math.sin(a) * w, y, Math.cos(a) * d]; };
  const chains = [...over, ...skirtChains({ name: "band", angles: [62], heights: [0.06, -0.04, -0.14, -0.24].map((h) => Y.hips + h), at, stiff: 0.07, firm: 0.15, carried: 0, over: "coat" })], bones = skeleton(MAN, { chains }), moves = movesFor(MAN, { bones, chains });
  for (const move of moves) {
    let deep = 0, apart = [];
    move.times.forEach((_, i) => {
      const w = worldAt(bones, move, i), hips = w.get("hips"), own = (n) => spin(hips.q.map((v, k) => (k < 3 ? -v : v)), w.get(n).at.map((v, k) => v - hips.at[k])).map((v, k) => v + bones[0].at[k]), far = (p) => Math.hypot(p[0], p[2]), last = w.get("band_62_3"), B = chains.find((c) => c.name === "band_62").points, tip = spin(hips.q.map((v, k) => (k < 3 ? -v : v)), last.at.map((v, k) => v + spin(last.q, B[3].map((x, n) => x - B[2][n]))[k] - hips.at[k])).map((v, k) => v + bones[0].at[k]), band = own("band_62_3"), y = band[1], beside = ["coat_50", "coat_90"].map((c) => { const [p, q] = [own(`${c}_2`), own(`${c}_3`)], k = Math.min(1, Math.max(0, (p[1] - y) / (p[1] - q[1]))); return p.map((v, n) => v + (q[n] - v) * k); });
      const turn = (p) => Math.atan2(p[0], p[2]), k = Math.min(1, Math.max(0, (turn(band) - turn(beside[0])) / (turn(beside[1]) - turn(beside[0])))), under = far(beside[0]) * (1 - k) + far(beside[1]) * k;
      deep = Math.max(deep, under - far(band)); apart.push(tip.map((v, n) => v - beside[0][n] * (1 - k) - beside[1][n] * k));
    });
    assert.ok(deep < 0.012, `${move.name}: ${(deep * 1000).toFixed(0)} mm under the coat`);
    const got = measure(move, bones, MAN, { chains }); assert.ok(got.stretch < 1e-4 && got.seam < 0.012 && got.jump < 34, `${move.name} ${JSON.stringify(got)}`);
    if (move.name === "strike") assert.ok(Math.max(...[0, 1, 2].map((n) => Math.max(...apart.map((a) => a[n])) - Math.min(...apart.map((a) => a[n])))) > 0.02, "it has a swing of its own");
  }
});

test("arms can stand off a wide coat, and the table of other people stays as it was", async () => {
  const wrist = (armsOut) => { const bones = skeleton(MAN), [stand] = movesFor(MAN, { bones, armsOut }); return worldAt(bones, stand, 0).get("hand_l").at[0]; };
  assert.ok(wrist(14) - wrist(0) > 0.08);
  assert.deepEqual(Object.keys((await import("../site/smooth/sculpt/person-moves.js")).MOVES), ["idle", "walk", "strike"]);
  assert.deepEqual(Object.keys(MOVES), ["stand", "walk", "strike", "hit"]);
});
