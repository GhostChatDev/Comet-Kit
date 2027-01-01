// Our pixel people bend like people: no elbow folds back or too far, no wrist is wrung, no hand goes through the head,
// and nothing jumps from one picture to the next.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";

const ROOT = new URL("../", import.meta.url);
// In the browser "/smooth/…", "/facet/…" and "/vendor/…" are the folders of the site.
registerHooks({ resolve: (name, context, next) => next(/^\/(smooth|facet|vendor)\//.test(name) ? new URL(`site${name}`, ROOT).href : name, context) });
await import(new URL("site/facet/moves-pixel.js", ROOT));
const { MOVES, stand } = await import(new URL("site/smooth/sculpt/person-moves.js", ROOT)), { bonesOf } = await import(new URL("site/facet/hero.js", ROOT));
const { SHIFT, back, movesFor, mul, turned } = await import(new URL("tools/sprites/moves.js", ROOT)), { actionOf, beatsOf } = await import(new URL("tools/sprites/actions.js", ROOT)), { SHEETS } = await import(new URL("tools/sprites/clips.js", ROOT)), { cutOf } = await import(new URL("tools/sprites/cuts.js", ROOT));

const { prepare } = await import(new URL("tools/sprites/joints.js", ROOT)), { kindOf } = await import(new URL("tools/sprites/body.js", ROOT)), { planes } = await import(new URL("site/facet/glow.js", ROOT));

const PEOPLE = JSON.parse(readFileSync(new URL("tools/sprites/people.json", ROOT))), CASTS = { medieval: "cast-medieval", modern: "cast-modern", heroes: "cast" };
const FIRST = Object.fromEntries(Object.entries(MOVES).map(([name, move]) => [name, move.pose]));
const CLIPS = ["idle", "walk", "strike", "run", "jump", "hurt", "fall", "cheer", "action"], LOOPS = ["idle", "walk", "run", "cheer", "action"], STEPS = 32;
const FAR = { strike: 45, action: 42, jump: 26, fall: 26, hurt: 20, run: 17 }; // the most a hand may travel in a 32nd of the move, cm
const less = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), unit = (v) => v.map((x) => x / Math.hypot(...v));
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * 180 / Math.PI;

for (const [who, { model }] of Object.entries(PEOPLE)) test(`${who} bends like a person`, async () => {
  const [group, key] = model.split("/"), person = (await import(new URL(`site/facet/${CASTS[group]}.js`, ROOT))).CAST.find((c) => c.id === key).make();
  for (const name in FIRST) MOVES[name].pose = FIRST[name];
  const held = person.hold && (person.hold.walk || person.hold.idle);
  if (held) for (const name of ["walk", "run", "jump", "hurt", "cheer", "fall"]) person.hold[name] ||= held;
  movesFor(key, person.hold); cutOf(key, person); delete MOVES.action; actionOf(key, held || {}, person);
  const bones = bonesOf(person.frame), at = Object.fromEntries(bones.map((b) => [b.name, b.at])), wrong = [];
  for (const clip of CLIPS) {
    let last = {};
    for (let i = 0; i <= STEPS; i += 1) {
      const t = i < STEPS ? i / STEPS : LOOPS.includes(clip) ? 0 : 0.9999, now = stand(bones, MOVES[clip].pose(t)), say = (what, n) => wrong.push(`${clip} ${t.toFixed(2)}: ${what} ${Math.round(n)}`);
      for (const side of ["l", "r"]) {
        const [upper, fore, hand] = ["upperarm", "forearm", "hand"].map((n) => now.get(`${n}_${side}`)), way = unit(less(at[`hand_${side}`], at[`forearm_${side}`]));
        const u = turned(upper.q, unit(less(at[`forearm_${side}`], at[`upperarm_${side}`]))), f = turned(fore.q, way), elbow = angle(u, f), wrist = angle(f, turned(hand.q, way));
        if (elbow > 150) say(`elbow ${side} folds too far`, elbow);
        if (wrist > 75) say(`wrist ${side} bends too far`, wrist);
        const head = turned(back(now.get("head").q), less(hand.at, now.get("head").at));
        if ((head[0] / 0.09) ** 2 + ((head[1] - 0.1) / 0.13) ** 2 + ((head[2] - 0.02) / 0.1) ** 2 < 1) say(`hand ${side} in the head`, 1);
        const place = less(hand.at, now.get("hips").at), gone = last[side] ? 100 * Math.hypot(...less(place, last[side])) : 0;
        if (gone > (FAR[clip] || 14)) say(`hand ${side} jumps cm`, gone);
        last[side] = place;
      }
    }
  }
  assert.deepEqual(wrong, []);
});

// The length of all edges that have a plane on one side only, in metres.
const open = (corners) => {
  const name = (c) => c.p.map((v) => Math.round(v * 1e5)).join(), edges = new Map();
  for (let i = 0; i < corners.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const ends = [corners[i + a], corners[i + b]].sort((x, y) => (name(x) < name(y) ? -1 : 1)), key = `${corners[i].piece} ${ends.map(name)}`;
    if (name(ends[0]) !== name(ends[1])) edges.set(key, [...(edges.get(key) || []), Math.hypot(...less(ends[0].p, ends[1].p))]);
  }
  return [...edges.values()].reduce((s, e) => s + (e.length === 1 ? e[0] : 0), 0);
};
test("the planes cut for bending leave no crack", async () => {
  for (const [who, { model }] of Object.entries(PEOPLE)) {
    const [group, key] = model.split("/"), person = (await import(new URL(`site/facet/${CASTS[group]}.js`, ROOT))).CAST.find((c) => c.id === key).make();
    const corners = planes(person.pieces).flatMap((t) => t.p.map((p, i) => ({ p, n: t.n, piece: t.piece, bones: t.bones[i].map((b) => [...b]), what: [0, 0, 0, 0], hang: [0, 0], grain: [0, 0] })));
    const before = open(corners), after = open(prepare(corners, bonesOf(person.frame), person.pieces.map((p) => kindOf(p, person.frame.spine.hips))));
    assert.ok(Math.abs(after - before) < 1e-3, `${who}: ${(after - before).toFixed(3)} m of cracks`);
  }
});

test("a standing foot goes back at one speed, and the hips are over the leg that carries", async () => {
  const person = (await import(new URL("site/facet/cast-modern.js", ROOT))).CAST.find((c) => c.id === "farmer").make(), bones = bonesOf(person.frame);
  for (const name in FIRST) MOVES[name].pose = FIRST[name];
  movesFor("farmer", person.hold);
  for (const [clip, from, to] of [["walk", 0.08, 0.46], ["run", 0.06, 0.34]]) {
    const at = (t) => { const f = stand(bones, MOVES[clip].pose(t)).get("foot_l"); return f.at[2] + turned(f.q, [0, -0.08, 0.1])[2]; }, a = at(from), b = at(to), speed = (a - b) / (to - from);
    assert.ok(speed > 0, clip);
    for (let t = from; t <= to; t += 0.02) assert.ok(Math.abs(at(t) - (a - speed * (t - from))) < 0.03, `${clip} ${t.toFixed(2)}: the foot slides ${(100 * (at(t) - (a - speed * (t - from)))).toFixed(1)} cm`);
    assert.ok(SHIFT[clip](0.2)[0] > 0 && SHIFT[clip](0.7)[0] < 0, clip); // left foot down: the hips go left
  }
});

test("every blow winds up, snaps, stands and comes home", () => {
  for (const [who, { model }] of Object.entries(PEOPLE)) for (const clip of ["strike", "action"]) {
    const { at, ticks, hit } = beatsOf(model.split("/")[1], clip);
    assert.ok(at.length === 8 && ticks.length === 8 && ticks.every((n) => Number.isInteger(n) && n > 1), who);
    assert.ok(at[0] === 0 && at.every((a, i) => a < 1 && (!i || a > at[i - 1])), `${who} ${clip}: ${at}`);
    if (hit === undefined) continue;
    assert.ok(ticks[hit - 1] === 2 && ticks[hit] > 2 && ticks.slice(0, hit).reduce((s, n) => s + n) >= 8, `${who} ${clip}: ${ticks}, hit ${hit}`);
  }
  for (const c of [...SHEETS.base, ...SHEETS.more]) if (c.at) assert.ok(c.at.length === c.ticks.length && c.at.every((a, i) => !i || a > c.at[i - 1]), c.clip);
});

test("the bow's string bends at the fingers, and the arrow is gone when he lets go", async () => {
  const { bowOf } = await import(new URL("tools/sprites/bow.js", ROOT)), person = (await import(new URL("site/facet/cast-medieval.js", ROOT))).CAST.find((c) => c.id === "hunter").make(), count = person.pieces.length;
  const bow = bowOf(person), still = person.pieces.flatMap((p) => p.points.flat()), tail = still.length - person.pieces.at(-1).points.length * 3, far = (a, b) => Math.hypot(...less(a, b));
  assert.equal(person.pieces.length, count + 1);
  const at = (a) => Array.from({ length: a.length / 3 }, (_, i) => a.slice(i * 3, i * 3 + 3)), fingers = [0.1, 1.1, -0.3], drawn = [...still], calm = [...still];
  bow(drawn, still, fingers); bow(calm, still, null);
  assert.equal(at(drawn.slice(0, tail)).filter((p, i) => far(p, at(still)[i]) > 1e-6).length, 3, "only the middle of the string moves");
  assert.ok(at(drawn.slice(0, tail)).filter((p) => far(p, fingers) < 0.02).length === 3);
  assert.ok(at(drawn.slice(tail)).some((p) => far(p, fingers) > 0.7), "the arrow reaches past the bow");
  assert.ok(at(calm.slice(tail)).every((p, _, all) => far(p, all[0]) < 1e-9), "no arrow to be seen");
});

test("a skirt lies over a lifted knee, and the leg does not come through", async () => {
  const { giveWay } = await import(new URL("tools/sprites/cloth.js", ROOT));
  for (const [cast, who] of [["cast-modern", "teacher"], ["cast-medieval", "guard"], ["cast-medieval", "monk"], ["cast-medieval", "king"]]) {
    const person = (await import(new URL(`site/facet/${cast}.js`, ROOT))).CAST.find((c) => c.id === who).make(), bones = bonesOf(person.frame), at = Object.fromEntries(bones.map((b) => [b.name, b.at]));
    const kinds = person.pieces.map((p) => kindOf(p, person.frame.spine.hips)), list = prepare(planes(person.pieces).flatMap((t) => t.p.map((p, c) => ({ p, n: t.n, piece: t.piece, bones: t.bones[c].map((b) => [...b]), what: [0, 0, 1, 0], hang: [0, 0], grain: [0, 0] }))), bones, kinds);
    const A = 65 / 57.3, lifted = (p) => { const [x, y, z] = less(p, at.thigh_l); return [x, y * Math.cos(A) + z * Math.sin(A), z * Math.cos(A) - y * Math.sin(A)].map((v, k) => v + at.thigh_l[k]); };
    const place = (name, p) => (/^(thigh|shin|foot)_l/.test(name) ? lifted(p) : p), skinned = list.flatMap((c) => c.bones.reduce((s, [b, k]) => place(b, c.p).map((v, i) => s[i] + v * k), [0, 0, 0])), after = [...skinned];
    giveWay(list, kinds, at)(after, place, (d) => d);
    const from = place("thigh_l", at.thigh_l), line = less(place("thigh_l", at.shin_l), from), inside = (a) => list.filter((c, i) => {
      if (kinds[c.piece] !== "skirt") return false;
      const v = less(a.slice(i * 3, i * 3 + 3), from), t = dot(v, line) / dot(line, line); return t > 0.25 && t < 0.9 && Math.hypot(...less(v, line.map((k) => k * t))) < 0.045;
    }).length;
    assert.ok(inside(skinned) > 0, `${who}: the test lifts the leg into the cloth`); assert.equal(inside(after), 0, `${who}: cloth is left inside the leg`);
    assert.ok(Math.max(...after.map((v, i) => Math.abs(v - skinned[i]))) < 0.3, `${who}: the cloth is thrown about`);
  }
});

test("what is sewn on an apron or a tabard is drawn above it, and the legs below", async () => {
  const { layersOf } = await import(new URL("tools/sprites/body.js", ROOT)), { CAST } = await import(new URL("site/facet/cast-medieval.js", ROOT));
  for (const [who, sewn] of [["knight", 79], ["guard", 62], ["smith", 55]]) {
    const person = CAST.find((c) => c.id === who).make(), kinds = person.pieces.map((p) => kindOf(p, person.frame.spine.hips)), up = layersOf(person.pieces, kinds, bonesOf(person.frame).find((b) => b.name === "hips").at[2]);
    const cloth = up.filter((v, i) => kinds[i] === "skirt"); assert.ok(up[sewn] > Math.max(...cloth) && Math.max(...cloth) > 0, `${who}: ${up[sewn]}`);
    assert.ok(Math.min(...up) < 0, `${who}: the legs lie under it`);
  }
  const viking = (await import(new URL("site/facet/cast.js", ROOT))).CAST.find((c) => c.id === "viking").make(), farmer = CAST.find((c) => c.id === "farmer").make();
  for (const [person, over, under] of [[viking, [80, 82, 84, 85], [69, 73]], [farmer, [61, 65, 66], [50, 63]]]) {
    const up = layersOf(person.pieces, person.pieces.map((p) => kindOf(p, person.frame.spine.hips)), bonesOf(person.frame).find((b) => b.name === "hips").at[2]);
    assert.ok(over.every((i) => up[i] > 0) && under.every((i) => up[i] < 0), "strips and patches hang on the cloth, legs are under it");
  }
});

test("a sword is wound up behind him and is straight on the foe when it hits", async () => {
  for (const who of ["knight", "viking", "swordsman"]) {
    const [group, key] = PEOPLE[who].model.split("/"), person = (await import(new URL(`site/facet/${CASTS[group]}.js`, ROOT))).CAST.find((c) => c.id === key).make(), bones = bonesOf(person.frame);
    for (const name in FIRST) MOVES[name].pose = FIRST[name];
    movesFor(key, person.hold); const blade = cutOf(key, person), { at, hit } = beatsOf(key, "strike");
    const look = (t) => { const w = stand(bones, MOVES.strike.pose(t)), hand = w.get("hand_r"), [tip, base] = [blade.tip, blade.base].map((v) => turned(hand.q, v)); return { way: unit(less(tip, base)), ahead: hand.at[2] - w.get("chest").at[2], high: hand.at[1] - w.get("upperarm_r").at[1] }; };
    const wound = look(at[2]), struck = look(at[hit]);
    assert.ok(wound.way[2] < -0.5 && wound.high > 0, `${who} winds up over the shoulder: ${JSON.stringify(wound)}`);
    assert.ok(struck.way[2] > 0.85 && struck.ahead > 0.35, `${who} hits straight ahead: ${JSON.stringify(struck)}`);
  }
});

test("the egg flies and comes back into the pan, and an arrow let go leaves the bow", async () => {
  const { eggOf, tossed } = await import(new URL("tools/sprites/egg.js", ROOT)), { bowOf, flown } = await import(new URL("tools/sprites/bow.js", ROOT));
  const chef = (await import(new URL("site/facet/cast-modern.js", ROOT))).CAST.find((c) => c.id === "chef").make(), still = chef.pieces.flatMap((p) => p.points.flat()), up = still.slice();
  eggOf(chef)(up, still, 0.2); const moved = still.filter((v, i) => Math.abs(up[i] - v) > 0.1).length;
  assert.ok(moved > 10 && moved < 60, `${moved} corners`); assert.ok(tossed(0.56) > 0.15 && tossed(0) === 0 && tossed(0.9) === 0);
  const hunter = (await import(new URL("site/facet/cast-medieval.js", ROOT))).CAST.find((c) => c.id === "hunter").make(), bow = bowOf(hunter), rest = hunter.pieces.flatMap((p) => p.points.flat()), tail = rest.length - hunter.pieces.at(-1).points.length * 3;
  const place = (gone) => { const a = rest.slice(); bow(a, rest, null, gone); return a.slice(tail, tail + 3); };
  assert.ok(Math.hypot(...less(place(0.5), place(0.1))) > 0.39); assert.ok(flown(0.5) === null && flown(0.67) > 0.1 && flown(0.8) === null);
});

test("who falls lets go: what he held lies whole on the ground, and nothing is under it", async () => {
  const { dropOf, heldIn } = await import(new URL("tools/sprites/ground.js", ROOT)), { handsOf } = await import(new URL("tools/sprites/joints.js", ROOT));
  for (const who of ["knight", "wizard", "guard", "king"]) {
    const person = (await import(new URL("site/facet/cast-medieval.js", ROOT))).CAST.find((c) => c.id === who).make(), bones = bonesOf(person.frame), hands = handsOf(person, bones);
    const pieces = person.pieces.flatMap((p, i) => p.points.map(() => i)), still = person.pieces.flatMap((p) => p.points.flat()), held = new Set(heldIn(person, hands, "r").map((p) => person.pieces.indexOf(p)));
    assert.ok(held.size > 0, `${who} holds something`);
    const lay = (u) => { const a = still.slice(); dropOf(person, hands, bones, () => false, (i) => pieces[i])(a, still.slice(), still, u, (s) => ({ at: bones.find((b) => b.name === `hand_${s}`).at, q: [0, 0, 0, 1] }), 0); return a; };
    const own = (a) => pieces.flatMap((p, i) => (held.has(p) ? [a.slice(i * 3, i * 3 + 3)] : [])), before = own(still), early = own(lay(0.1)), after = own(lay(1));
    assert.ok(early.every((p, i) => Math.hypot(...less(p, before[i])) < 0.02), `${who} still holds it at the start`);
    assert.ok(after.every((p) => p[1] > 0) && Math.max(...after.map((p) => p[1])) < 0.35, `${who}: it lies on the ground`);
    for (let i = 1; i < before.length; i += 1) assert.ok(Math.abs(Math.hypot(...less(before[i], before[0])) - Math.hypot(...less(after[i], after[0]))) < 0.03, `${who}: it stays whole`);
  }
});

test("a hood leaves the nose and the eyes to be seen from the side", async () => {
  const { openFace } = await import(new URL("tools/sprites/heads.js", ROOT));
  for (const who of ["rogue", "monk"]) {
    const person = (await import(new URL("site/facet/cast-medieval.js", ROOT))).CAST.find((c) => c.id === who).make(); openFace(person, who);
    const far = (ps) => Math.max(...ps.flatMap((p) => p.points.map((q) => q[2]))), hood = person.pieces.filter((p) => p.points.length === 108 && p.bones.every((b) => b.some(([n]) => n === "head" || n === "neck")));
    assert.equal(hood.length, 1); assert.ok(far(hood) < far(person.pieces.filter((p) => p.faces.some((f) => f.c === "eyeWhite"))), who);
  }
});

test("the hammer stops on the anvil, and the anvil is only there while the smith works", async () => {
  const { workOf } = await import(new URL("tools/sprites/work.js", ROOT)), person = (await import(new URL("site/facet/cast-medieval.js", ROOT))).CAST.find((c) => c.id === "smith").make(), bones = bonesOf(person.frame), own = person.pieces.length;
  for (const name in FIRST) MOVES[name].pose = FIRST[name];
  const held = person.hold && (person.hold.walk || person.hold.idle); movesFor("smith", person.hold); cutOf("smith", person); delete MOVES.action; actionOf("smith", held || {}, person);
  const { at, hit } = beatsOf("smith", "action"), now = stand(bones, MOVES.action.pose(at[hit])), hand = now.get("hand_r"), rest = bones.find((b) => b.name === "hand_r").at, floor = Math.min(...["l", "r"].map((s) => now.get(`foot_${s}`).at[1] + turned(now.get(`foot_${s}`).q, [0, -bones.find((b) => b.name === `foot_${s}`).at[1], 0.1])[1]));
  const head = person.pieces.filter((p) => p.faces.every((f) => /iron|steel/.test(f.c)) && p.bones.flat().every(([b]) => b === "hand_r")).flatMap((p) => p.points).map((p) => turned(hand.q, less(p, rest)).map((v, k) => v + hand.at[k])), low = Math.min(...head.map((p) => p[1])) - floor;
  const work = workOf("smith", person), pieces = person.pieces.flatMap((p, i) => p.points.map(() => i)), still = person.pieces.flatMap((p) => p.points.flat()), lay = (shown) => { const a = still.slice(); work(a, still.slice(), still, still, (i) => pieces[i], [0, 1, 0], shown); return pieces.flatMap((p, i) => (p >= own ? [a.slice(i * 3, i * 3 + 3)] : [])); };
  const top = Math.max(...person.pieces.slice(own).filter((p) => p.faces[0].c === "steel").flatMap((p) => p.points.map((q) => q[1])));
  assert.ok(Math.abs(low - top) < 0.06, `the head is ${Math.round(100 * (low - top))} cm over the anvil`);
  assert.ok(lay(false).every((p) => p.join() === "0,1,0")); assert.ok(Math.max(...lay(true).map((p) => p[1])) > 0.7);
});

test("who thrusts a pole has both hands on it from the wind-up until after the hit", async () => {
  const { shaftOf } = await import(new URL("tools/sprites/moves.js", ROOT));
  for (const who of ["wizard", "guard", "farmer", "farmhand"]) {
    const [group, key] = PEOPLE[who].model.split("/"), person = (await import(new URL(`site/facet/${CASTS[group]}.js`, ROOT))).CAST.find((c) => c.id === key).make(), bones = bonesOf(person.frame), id = who;
    for (const name in FIRST) MOVES[name].pose = FIRST[name];
    movesFor(id, person.hold); cutOf(id, person); const pole = shaftOf(person, bones), { at, hit } = beatsOf(id, "strike");
    for (const t of at.slice(2, hit + 2)) {
      const now = stand(bones, MOVES.strike.pose(t)), r = now.get("hand_r"), way = turned(r.q, pole.way), gap = less(now.get("hand_l").at, turned(r.q, pole.at).map((v, i) => v + r.at[i])), along = gap.reduce((s, v, i) => s + v * way[i], 0);
      const off = 100 * Math.hypot(...gap.map((v, i) => v - along * way[i])); assert.ok(off < 15 && along > 0.08, `${who} at ${t}: ${Math.round(off)} cm beside the pole, ${Math.round(100 * along)} cm ahead`);
    }
  }
});
