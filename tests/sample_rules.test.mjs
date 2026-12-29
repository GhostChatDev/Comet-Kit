// The game sample's rules, played without a page: fixed steps, seeded, one contact per strike.
// Run: node --test tests/sample_rules.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createFight, stepFight, phaseOf } from "../site/sample-rules.js";
import { MOVES, GUARD, ROOM, STEPS_PER_SECOND } from "../site/sample-moves.js";

const NONE = {};
/** Play until the fight is over or `most` steps passed; `player(state)` gives each step's input. */
function play(player, { seed = 1, most = 60 * STEPS_PER_SECOND, state = createFight(seed) } = {}) {
  const events = [];
  for (let i = 0; i < most && !state.over; i += 1) {
    const made = stepFight(state, player(state));
    state = made.state;
    events.push(...made.events.map((e) => ({ ...e, step: state.step })));
  }
  return { state, events };
}
const contacts = (events, by) => events.filter((e) => e.type === "contact" && (!by || e.by === by));
const gap = (s) => Math.abs(s.foe.x - s.hero.x);
/** A fight with the two standing `apart` hero heights from each other. */
function close(apart = 0.8, seed = 1) {
  const s = createFight(seed);
  s.foe.x = s.hero.x + apart;
  return s;
}
/** Strike once, then stand until the strike is over. */
const once = (key, state) => {
  let pressed = false;
  return play(() => (pressed ? NONE : ((pressed = true), { [key]: true })), { state, most: 70 });
};
/** Guard `early` steps before the foe's swing would land (negative: after it). */
function guardAt(early) {
  let state = close();
  state.foe.wait = 1;
  let block = null;
  for (let i = 0; i < 120 && !block; i += 1) {
    const { foe } = state;
    const due = foe.act === "strike" && foe.t === MOVES.swing.windup - early;
    const made = stepFight(state, due ? { guard: true } : NONE);
    state = made.state;
    block = contacts(made.events, "foe")[0];
  }
  return block.outcome;
}
/** A player who waits for the swing, guards it, then answers. */
function careful(s) {
  const { hero, foe } = s;
  if (foe.act === "strike" && foe.t === MOVES.swing.windup - 5) return { guard: true };
  if (hero.act !== "ready") return NONE;
  if (gap(s) > 0.9) return { move: 1 };
  if (foe.act === "reel") {
    const left = foe.length - foe.t;
    if (left > MOVES.shove.windup + 2 && !foe.shoved) return { shove: true };
    if (left > MOVES.jab.windup) return { jab: true };
  }
  return NONE;
}

test("the same seed and input give the same fight", () => {
  const a = play(careful, { seed: 7 }), b = play(careful, { seed: 7 });
  assert.deepEqual(a, b);
  assert.notDeepEqual(play(() => NONE, { seed: 2 }).events, play(() => NONE, { seed: 3 }).events);
});

test("a step changes nothing in the state it was given", () => {
  const state = close();
  const before = structuredClone(state);
  stepFight(state, { jab: true, move: 1 });
  assert.deepEqual(state, before);
});

test("a strike gives one swing and one contact, after its wind-up", () => {
  const { events } = once("jab", close());
  const mine = events.filter((e) => e.by === "hero");
  assert.deepEqual(mine.map((e) => e.type), ["swing", "contact"]);
  assert.equal(mine[0].step, MOVES.jab.windup + 1);
  assert.equal(mine[1].step, mine[0].step);
});

test("out of reach is a miss: no damage and nothing changes on the other side", () => {
  const { state, events } = once("jab", close(MOVES.jab.reach + 0.05));
  const [contact] = contacts(events, "hero");
  assert.equal(contact.outcome, "miss");
  assert.equal(contact.damage, 0);
  assert.equal(state.foe.health, createFight(1).foe.health);
});

test("the foe's cover stops a strike; its open recovery does not", () => {
  const covered = once("jab", close());
  assert.equal(contacts(covered.events, "hero")[0].outcome, "block");
  assert.equal(covered.state.foe.health, createFight(1).foe.health);
  const open = close();
  Object.assign(open.foe, { act: "strike", move: "swing", t: MOVES.swing.windup + MOVES.swing.active, landed: true,
    length: MOVES.swing.windup + MOVES.swing.active + MOVES.swing.recover });
  assert.equal(phaseOf(open.foe), "recover");
  const hit = once("jab", open);
  assert.equal(contacts(hit.events, "hero")[0].outcome, "hit");
  assert.equal(hit.state.foe.health, open.foe.health - MOVES.jab.damage);
});

test("a guard works in its window; too early and too late do not", () => {
  assert.equal(guardAt(0), "block");
  assert.equal(guardAt(GUARD.open - 1), "block");
  assert.equal(guardAt(GUARD.open), "hit");
  assert.equal(guardAt(-1), "hit");
});

test("pressing guard again and again blocks nothing after the first window", () => {
  let n = 0;
  for (const every of [1, 2, 7, GUARD.rest - 1]) {
    const { events } = play((s) => ({ guard: s.step % every === 0 }), { seed: 4 });
    n += contacts(events, "foe").filter((e) => e.outcome === "block").length;
  }
  assert.equal(n, 0);
});

test("a blocked swing leaves the foe reeling and open", () => {
  const start = close();
  start.foe.wait = 1;
  let made = { state: start, events: [] };
  while (!contacts(made.events, "foe").length) {
    made = stepFight(made.state, made.state.foe.t === MOVES.swing.windup - 5 ? { guard: true } : NONE);
  }
  assert.equal(made.state.foe.act, "reel");
  assert.equal(made.state.hero.health, start.hero.health);
  const answer = once("shove", made.state);
  assert.equal(contacts(answer.events, "hero")[0].outcome, "hit");
});

test("careful play beats the foe; standing still or mashing loses", () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    assert.equal(play(careful, { seed }).state.over, "hero", `careful, seed ${seed}`);
    assert.equal(play(() => NONE, { seed }).state.over, "foe", `idle, seed ${seed}`);
    for (const keys of [{ jab: true }, { shove: true }, { jab: true, guard: true }, { jab: true, shove: true, guard: true }]) {
      const mash = play((s) => ({ ...keys, move: gap(s) > 0.8 ? 1 : 0 }), { seed });
      assert.equal(mash.state.over, "foe", `mashing ${Object.keys(keys)}, seed ${seed}`);
    }
  }
});

test("walking stays in the room and never through the other one", () => {
  const left = play(() => ({ move: -1 }), { most: 300 }).state;
  assert.ok(left.hero.x >= ROOM.left);
  const right = play(() => ({ move: 1 }), { most: 300 }).state;
  assert.ok(right.foe.x - right.hero.x >= ROOM.apart - 1e-9);
});

test("nothing happens after the fight is over", () => {
  const { state } = play(() => NONE);
  const after = stepFight(state, { jab: true, move: 1 });
  assert.deepEqual(after.events, []);
  assert.deepEqual(after.state, state);
});
