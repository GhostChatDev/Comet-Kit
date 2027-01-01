// The painted people move like people: joints stay inside human limits, a standing foot does not slide, no stroke flickers,
// and every picture of a move is whole. The same limits as our pixel people.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { FIVE } from "../painted/people/five.js";
import { person } from "../painted/people/person.js";
import { footAt, footSize } from "../painted/people/bones.js";
import { CLIPS, framesOf, boardOf } from "../painted/people/moves.js";
import { LIMITS, STANCE, strideOf } from "../painted/people/pose.js";
import { RUN, runSpeed } from "../painted/people/actions.js";

const need = createRequire(import.meta.url);
let chromium = null;
try { ({ chromium } = need("playwright")); } catch { /* not installed */ }
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const bend = (a, b, c) => { const d = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); return Math.atan2(Math.sin(d), Math.cos(d)) * 180 / Math.PI; };
// How far a joint may go in a 48th of a move. The pixel people's numbers (45, 20 and 17 cm in a 32nd) for a person 830 high here.
const FAR = { strike: 147, hit: 65, run: 55, wave: 65 };
const STEPS = 48, still = Object.fromEntries(Object.keys(FIVE).map((who) => [who, person(FIVE[who])]));
const at = (who, clip, t) => person(FIVE[who], clip, t).bones;

for (const who of Object.keys(FIVE)) test(`${who} bends like a person`, (t) => {
  let most = 0;
  const J0 = still[who].bones, f = footSize(still[who].recipe, J0), length = (l) => far(l.hip, l.knee) + far(l.knee, footAt(l, f)(0, 60));
  for (const clip of CLIPS) {
    let last = null;
    for (let i = 0; i <= STEPS; i++) {
      const J = at(who, clip, i / STEPS), say = `${clip} ${(i / STEPS).toFixed(2)}`;
      for (const side of ["near", "far"]) {
        const a = J[side]; assert.ok(Math.abs(bend(a.shoulder, a.elbow, a.wrist)) <= LIMITS.elbow, `${say}: elbow`);
        assert.ok(Math.abs(far(a.shoulder, a.elbow) - J0.upper) < .6 && Math.abs(far(a.elbow, a.wrist) - J0.fore) < .6, `${say}: the ${side} arm keeps its length`);
      }
      for (const side of ["nearLeg", "farLeg"]) {
        const l = J[side], k = bend(l.hip, l.knee, footAt(l, f)(0, 60)); assert.ok(Math.abs(length(l) - length(J0[side])) < 1, `${say}: the ${side} keeps its length`);
        if (clip === "walk" || clip === "run") assert.ok(k > 0 && k <= LIMITS.knee, `${say}: a knee bends back only, ${k.toFixed(0)}`); else assert.ok(Math.abs(k) <= LIMITS.knee, `${say}: knee`);
      }
      const { elbow, wrist } = J.far, turn = Math.atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]) - J.angle, held = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * 180 / Math.PI;
      assert.ok(held <= LIMITS.wrist, `${say}: the wrist that holds bends ${held.toFixed(0)}`); most = Math.max(most, held);
      const now = [J.near.elbow, J.near.wrist, J.far.elbow, J.far.wrist, J.nearLeg.knee, J.nearLeg.ankle, J.farLeg.knee, J.farLeg.ankle, J.neck, J.chin];
      if (last) now.forEach((p, n) => assert.ok(far(p, last[n]) < (FAR[clip] || 30), `${say}: joint ${n} jumps ${far(p, last[n]).toFixed(0)}`));
      last = now;
    }
    assert.deepEqual(at(who, clip, 1), at(who, clip, 0), `${clip} closes`);
  }
  t.diagnostic(`the holding wrist bends ${most.toFixed(0)} degrees at most`);
});

test("running, the foot that stands goes back at one speed, and both feet leave the ground between two steps", () => {
  for (const who of Object.keys(FIVE)) {
    const J0 = still[who].bones, f = footSize(still[who].recipe, J0), low = (l) => Math.max(...[[-48, 0], [62, 0], [95, 0]].map((p) => footAt(l, f)(...p)[1]));
    for (const [side, late] of [["nearLeg", 0], ["farLeg", .5]]) for (const [from, to, on] of [[.005, .055, -48], [.065, RUN.stance - .005, 62]]) {
      const place = (u) => footAt(at(who, "run", u - late + 1)[side], f)(on, 0), [x0] = place(from);
      for (let u = from; u <= to; u += .01) { const [x, y] = place(u); assert.ok(Math.abs(x - (x0 - runSpeed(J0) * (u - from))) < .5, `${who} ${side} ${u.toFixed(2)} slides`); assert.ok(Math.abs(y - 1040) < .5, `${who} ${side} ${u.toFixed(2)} leaves the ground`); }
    }
    const J = at(who, "run", (RUN.stance + .5) / 2); assert.ok(low(J.nearLeg) < 1039 && low(J.farLeg) < 1039, `${who} does not fly: ${low(J.nearLeg).toFixed(0)}, ${low(J.farLeg).toFixed(0)}`);
  }
});

test("a blow winds up slowly, snaps, stands and comes home; its pictures are in order", () => {
  for (const who of Object.keys(FIVE)) {
    const r = still[who].recipe, { at: when, ticks, hit } = framesOf(r, "strike"), fist = (t) => at(who, "strike", t).grip, back = ticks.slice(0, hit).reduce((a, b) => a + b);
    for (const clip of CLIPS) { const c = framesOf(r, clip); assert.ok(c.at.length === c.ticks.length && c.at[0] === 0 && c.at.every((t, i) => t < 1 && (!i || t > c.at[i - 1])) && c.ticks.every((n) => Number.isInteger(n) && n > 1), `${who} ${clip}`); }
    assert.equal(ticks[hit - 1], 2); assert.ok(ticks[hit] > 2 && back >= 14, `${who}: ${ticks}`);
    assert.ok(fist(when[hit])[0] > fist(0)[0] + 20 && far(fist(when[hit]), fist(.36)) > 60, `${who} strikes ahead`);
  }
});

test("walking, the foot that stands goes back at one speed and its leg is nearly straight", () => {
  for (const who of Object.keys(FIVE)) for (const [side, late] of [["nearLeg", 0], ["farLeg", .5]]) {
    const J0 = still[who].bones, f = footSize(still[who].recipe, J0), speed = 2 * strideOf(J0) / STANCE;
    const place = (u) => { const l = at(who, "walk", u - late + 1)[side]; return footAt(l, f)(u < .1 ? -48 : 62, 0); };   // the heel first, then the ball
    for (const [from, to] of [[.005, .095], [.105, STANCE - .005]]) for (let u = from; u <= to; u += .01) {
      const [x, y] = place(u), [x0] = place(from); assert.ok(Math.abs(x - (x0 - speed * (u - from))) < .5, `${who} ${side} ${u.toFixed(2)} slides`); assert.ok(Math.abs(y - 1040) < .5, `${who} ${side} ${u.toFixed(2)} leaves the ground`);
    }
    const l = at(who, "walk", .3 - late + 1)[side]; assert.ok(bend(l.hip, l.knee, footAt(l, f)(0, 60)) < 30, `${who} ${side}: crouches`);
  }
});

// Runs in the page: every picture of one clip, whole or not, and how much the paint changes from one to the next.
const watch = async ([who, clip, when]) => {
  const { LAYER } = await import("./brush.js"), { layers, stackUp } = await import("./stack.js"), { FIVE } = await import("./five.js"), { person } = await import("./person.js");
  const n = when.length, wide = 400, out = { floating: [], bodies: [], cut: 0, holes: [], soles: [], strokes: 0, other: [], most: 0, turn: 0, over: 0, seen: 0, wild: 0, where: {} };
  const dots = (c) => c.getContext("2d").getImageData(0, 0, c.width, c.height).data, LIMBS = /arm|leg|hand|grip|item|tails|hair/;
  const areas = (m, value, high) => {
    const seen = new Uint8Array(m.length), found = [];
    for (let s = 0; s < m.length; s++) { if (seen[s] || m[s] !== value) continue; const a = [s]; seen[s] = 1;
      for (let i = 0; i < a.length; i++) { const x = a[i] % wide; for (const q of [x ? a[i] - 1 : -1, x < wide - 1 ? a[i] + 1 : -1, a[i] - wide, a[i] + wide]) if (q >= 0 && q < wide * high && !seen[q] && m[q] === value) { seen[q] = 1; a.push(q); } } found.push(a); }
    return found;
  };
  const inside = ([x, y, , , p]) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) on = !on; return on; };
  const known = new Map(), reach = (p, q) => { if (!known.has(p)) known.set(p, Math.max(...p.map((v, i) => Math.hypot(v[0] - q[i][0], v[1] - q[i][1])))); return known.get(p); };   // how far the edge of this form went
  // how far the bones of an arm or a leg turned meanwhile: its strokes turn with them
  const turned = (name, a, b) => {
    const way = (J, p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]), by = { "near arm": ["near", "shoulder", "elbow", "wrist"], "far arm": ["far", "shoulder", "elbow", "wrist"], "near leg": ["nearLeg", "hip", "knee", "ankle"], "far leg": ["farLeg", "hip", "knee", "ankle"] }[name]; if (!by) return 0;
    const [side, p, q, e] = by, gone = (m, n) => { const d = way(a, a[side][m], a[side][n]) - way(b, b[side][m], b[side][n]); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 57.3; }; return Math.max(gone(p, q), gone(q, e));
  };
  let before = null, was = "", bones = null;
  for (let f = 0; f < n; f++) {
    const figure = person(FIVE[who], clip, when[f]), now = {}, hand = figure.bones.free || "";
    for (const p of figure.pieces) { const paint = p.draw; p.draw = (c) => { const mine = now[p.name] = []; LAYER.note = (x, y, a, col, form) => mine.push([x, y, a, col.join(), form]); paint(c); }; }
    const list = layers(figure, wide), all = stackUp(list), high = all.height, mask = (d) => Uint8Array.from({ length: wide * high }, (_, i) => d[i * 4 + 3] > 127 ? 1 : 0);
    const edge = (i) => i % wide === 0 || i % wide === wide - 1 || i < wide || i >= wide * (high - 1), m = mask(dots(all)), data = list.map((p) => dots(p.canvas)), masks = data.map(mask);
    out.bodies.push(areas(m, 1, high).length); out.cut += m.filter((v, i) => v && edge(i)).length;
    masks.forEach((own, i) => { for (const a of areas(own, 1, high)) if (!a.some((d) => masks.some((o, j) => j !== i && o[d]))) out.floating.push(`${f} ${list[i].name}`); });
    // Between an arm or a leg and the body there may be a gap of any size: it opens and closes as he moves. Elsewhere there may not.
    for (const a of areas(m, 0, high)) if (a.length < 55 * (960 / figure.at[2]) ** 2 && !a.some(edge)) { const by = list.filter((_, i) => a.some((d) => [1, -1, wide, -wide].some((q) => masks[i][d + q]))).map((p) => p.name); if (by.filter((name) => LIMBS.test(name)).length < 1 || by.length < 2) out.holes.push(`${f} ${by.join("+")} ${a.length} dots at ${a[0] % wide},${Math.floor(a[0] / wide)}`); }
    out.soles.push(Math.max(...["near leg", "far leg"].map((name) => Math.floor(masks[list.findIndex((p) => p.name === name)].lastIndexOf(1) / wide))) * figure.at[2] / wide + figure.at[1]);
    // Every brush stroke again in the next picture: the same one, in the same colour, only carried along with its piece.
    // Only a hand that opens or closes is another painting.
    if (before) for (const name in now) { if (hand !== was && (name === "hands" || name === "grip")) continue; const old = before[name] || []; if (old.length !== now[name].length) out.other.push(`${f} ${name}: ${old.length} and ${now[name].length} strokes`); else now[name].forEach((a, i) => { const b = old[i]; if (a[4].length !== b[4].length) return void out.other.push(`${f} ${name}: stroke ${i} is on another form`); if (a[3] !== b[3]) out.other.push(`${f} ${name}: stroke ${i} changes colour`); if (!inside(a) || !inside(b)) return; out.seen++; const free = reach(a[4], b[4]); out.over = Math.max(out.over, Math.hypot(a[0] - b[0], a[1] - b[1]) - free); const way = Math.abs(Math.atan2(Math.sin(a[2] - b[2]), Math.cos(a[2] - b[2]))) * 57.3; if (way > 60 + turned(name, figure.bones, bones)) { out.wild++; out.where[name] = (out.where[name] || 0) + 1; } out.most = Math.max(out.most, Math.hypot(a[0] - b[0], a[1] - b[1])); out.turn = Math.max(out.turn, way); }); }
    before = now; was = hand; bones = figure.bones; out.strokes = Object.values(now).reduce((s, l) => s + l.length, 0);
  }
  LAYER.note = null; out.other = out.other.slice(0, 5);
  return out;
};

test("every picture of a move, painted in the browser", { skip: !chromium && "needs playwright" }, async (t) => {
  const { openPage } = need("../tools/paint_people.cjs"), browser = await chromium.launch(), jobs = Object.keys(FIVE).flatMap((who) => CLIPS.map((clip) => [who, clip, framesOf(still[who].recipe, clip).at])), got = [];
  try { const left = [...jobs]; await Promise.all([0, 1, 2, 3].map(async () => { for (let job; (job = left.shift());) { const page = await openPage(browser); got.push([job, await page.evaluate(watch, job)]); await page.close(); } })); } finally { await browser.close(); }
  for (const [[who, clip], o] of got) await t.test(`${who} ${clip}`, async (t) => {
    t.diagnostic(`${o.strokes} strokes, the most one moves ${o.most.toFixed(1)}, turns ${o.turn.toFixed(0)} degrees; ${o.wild} of ${o.seen} turn 60 more than their bone ${JSON.stringify(o.where)}; soles ${Math.min(...o.soles).toFixed(1)} to ${Math.max(...o.soles).toFixed(1)}`);
    await t.test("one body, nothing floats, nothing is cut off", () => { assert.deepEqual(o.floating, []); assert.ok(o.bodies.every((n) => n === 1), o.bodies.join()); assert.equal(o.cut, 0); });
    await t.test("no small hole", () => assert.deepEqual(o.holes, []));
    await t.test("no stroke flickers or changes colour", () => { assert.deepEqual(o.other, []); assert.ok(o.over < 1, `a stroke goes ${o.over} further than its form`); assert.ok(o.wild / o.seen < .002, `${o.wild} of ${o.seen} turn round`); });
    await t.test("a foot is always on the ground line, to three dots of this small picture", () => { const dot = boardOf(clip)[2] / 400; for (const y of o.soles) assert.ok(y - 1040 <= 3.1 * dot && (clip === "run" || 1040 - y <= 3.1 * dot), `${y}`); assert.ok(o.soles.some((y) => Math.abs(y - 1040) <= 3.1 * dot)); });
  });
});
