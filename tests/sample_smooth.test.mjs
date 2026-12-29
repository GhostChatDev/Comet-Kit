// Movement that flows, a view that frames the two, and a belt that stays in.
// Run: node --test tests/sample_smooth.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createTween, STEPS_BETWEEN, warmUp } from "../site/sample-tween.js";
import { blendRecipe, poseRecipe, POSE_NAMES } from "../site/sample-poses.js";
import { FIGHTER_TALL, frameOf, follow, extent } from "../site/sample-camera.js";
import { createFight, stepFight } from "../site/sample-rules.js";
import { MOVES, ROOM } from "../site/sample-moves.js";
import { heroFromWords } from "../site/character-words.js";
import { findProblems } from "../site/recipe-rules.js";

/** A fight stepped with its two tweens, as the page does it. */
function watch(state, player, steps, each) {
  const tweens = { hero: createTween(), foe: createTween() }, walked = { hero: 0, foe: 0 };
  for (let i = 0; i < steps; i += 1) {
    const made = stepFight(state, player(state));
    const walking = {};
    for (const side of ["hero", "foe"]) {
      const gone = (made.state[side].x - state[side].x) * made.state[side].facing * 34;
      walking[side] = Math.sign(gone);
      walked[side] += gone;
    }
    state = made.state;
    const shown = Object.fromEntries(["hero", "foe"].map((s) => [s, tweens[s].step(state, s, walking[s], walked[s])]));
    each(shown, made.events, state);
  }
}
const full = (shown, pose) => (shown.to === pose && shown.q === 1) || (shown.from === pose && shown.q === 0);
const close = (apart = 0.8) => { const s = createFight(1); s.foe.x = s.hero.x + apart; return s; };

test("at the contact step the striking arm is at full reach, hit, block or miss", () => {
  const seen = [];
  for (const key of ["jab", "shove"]) {
    for (const apart of [0.8, 2]) {
      let pressed = false;
      watch(close(apart), () => (pressed ? {} : ((pressed = true), { [key]: true })), 60, (shown, events) => {
        for (const e of events.filter((ev) => ev.type === "contact")) {
          seen.push(e.outcome);
          assert.ok(full(shown[e.by], `${e.move}-strike`), `${key} ${e.outcome}: ${JSON.stringify(shown[e.by])}`);
        }
      });
    }
  }
  for (const guard of [false, true]) {
    const start = close();
    start.foe.wait = 1;
    watch(start, (s) => ({ guard: guard && s.foe.act === "strike" && s.foe.t === MOVES.swing.windup - 5 }), 60, (shown, events) => {
      for (const e of events.filter((ev) => ev.type === "contact")) {
        seen.push(e.outcome);
        assert.ok(full(shown.foe, "swing-strike"), `foe ${e.outcome}: ${JSON.stringify(shown.foe)}`);
      }
    });
  }
  assert.deepEqual([...new Set(seen)].sort(), ["block", "hit", "miss"]);
});

test("a move flows through in-between steps and no step jumps a whole pose, except a blow", () => {
  let pressed = false, last = null, between = new Set();
  watch(close(2), () => (pressed ? {} : ((pressed = true), { shove: true })), 70, ({ hero: shown }) => {
    if (shown.q > 0 && shown.q < 1) between.add(`${shown.from}>${shown.to}:${shown.q}`);
    if (last && last.to !== shown.to) assert.ok(shown.q < 1, `${last.to} snaps to ${shown.to}`);
    last = shown;
  });
  assert.ok(between.size >= 8, `${between.size} in-between pictures`);
  assert.equal(STEPS_BETWEEN, 6);
});

test("the foe holds its raised arm, high and still, for most of the wind-up", () => {
  const start = close();
  start.foe.wait = 1;
  let held = 0;
  watch(start, () => ({}), MOVES.swing.windup, (shown) => { if (full(shown.foe, "swing-wind")) held += 1; });
  assert.ok(held >= 24, `${held} steps`);
});

test("every in-between is a recipe the kit accepts, and every one is warmed up", () => {
  const base = heroFromWords("big purple robot");
  const list = [...warmUp("hero").between, ...warmUp("foe").between];
  assert.ok(list.length > 100 && list.length < 180, `${list.length}`);
  for (const [from, to, q] of list) {
    assert.ok(POSE_NAMES.includes(from) && POSE_NAMES.includes(to) && q > 0 && q < 1, `${from} ${to} ${q}`);
  }
  for (const [from, to] of list.filter(([, , q]) => q === 0.5)) assert.deepEqual(findProblems(blendRecipe(base, from, to, 0.5)), [], `${from} > ${to}`);
  const reach = (q) => blendRecipe(base, "ready", "jab-strike", q).parts.find((p) => p.name === "hand_r").at[1];
  assert.ok(reach(0) < reach(0.5) && reach(0.5) < reach(1));
  assert.deepEqual(blendRecipe(base, "ready", "jab-strike", 1), poseRecipe(base, "jab-strike"));
});

test("the belt never sticks out past the hips, in any pose", () => {
  for (const words of ["blue knight", "big purple robot"]) {
    for (const name of POSE_NAMES) {
      const parts = poseRecipe(heroFromWords(words), name).parts;
      const [belt, hips] = ["belt", "hips_l"].map((n) => parts.find((p) => p.name === n));
      assert.ok(belt.at[1] >= hips.at[1] - 1 && belt.at[1] + belt.size[1] <= hips.at[1] + hips.size[1] + 1, `${words} ${name}`);
      assert.equal(belt.size[1], hips.size[1]);
    }
  }
});

test("the view frames the two: about half the height when close, never cut off, no jumps", () => {
  for (const [wide, tall] of [[716, 536], [828, 414]]) {
    const near = frameOf([extent(1.5), extent(2.2)], wide, tall);
    const share = (near.body * FIGHTER_TALL) / tall;
    assert.ok(share > 0.45 && share < 0.55, `${wide}: ${share}`);
    let cam = null, state = createFight(2);
    const spans = () => ["hero", "foe"].map((s) => extent(state[s].x, !state[s].health));
    for (let i = 0; i < 900 && !state.over; i += 1) {
      state = stepFight(state, { move: Math.floor(i / 90) % 2 ? -1 : 1 }).state;
      const next = follow(cam, spans(), wide, tall);
      const left = next.mid - wide / next.body / 2, right = left + wide / next.body;
      for (const [s, x] of [["hero", state.hero.x], ["foe", state.foe.x]]) {
        assert.ok(x - 0.4 >= left && x + 0.4 <= right, `${wide} step ${i}: ${s} is cut off`);
      }
      if (cam && !state.over) assert.ok(Math.abs(next.body / cam.body - 1) < 0.04 && Math.abs(next.mid - cam.mid) < 0.05, `step ${i} jumps`);
      cam = next;
    }
  }
  assert.ok(ROOM.right > ROOM.left);
});

test("the pose follows the fight: wind-up, strike, recovery, ready", () => {
  let pressed = false;
  const seen = [];
  watch(close(2), () => (pressed ? {} : ((pressed = true), { jab: true })), 40, ({ hero }) => seen.push(hero.to));
  assert.deepEqual(seen.filter((pose, i) => pose !== seen[i - 1]), ["jab-wind", "jab-strike", "jab-back", "ready"]);
});

test("the raised guard stays in the picture for a moment after it has blocked", () => {
  const start = close();
  start.foe.wait = 1;
  let after = null;
  watch(start, (s) => ({ guard: s.foe.act === "strike" && s.foe.t === MOVES.swing.windup - 5 }), 90, ({ hero }, events) => {
    if (events.some((e) => e.type === "contact" && e.outcome === "block")) after = 0;
    else if (after !== null) after += 1;
    if (after === 6) assert.ok(full(hero, "guard"), JSON.stringify(hero));
    if (after === 30) assert.ok(full(hero, "ready"), JSON.stringify(hero));
  });
  assert.ok(after >= 30, "the swing was blocked");
});

test("a plain fight asks for no picture that was not warmed up", () => {
  const known = Object.fromEntries(["hero", "foe"].map((side) => {
    const { keys, between } = warmUp(side);
    return [side, new Set([...keys, ...between.map(([a, b, q]) => `${a}>${b}:${q}`)])];
  }));
  let pressed = 0;
  const player = (s) => (s.foe.x - s.hero.x > 0.9 ? { move: 1 } : s.foe.act === "reel" && !pressed++ ? { jab: true } : {});
  watch(createFight(3), player, 500, (shown) => {
    for (const side of ["hero", "foe"]) {
      const { from, to, q } = shown[side], key = q <= 0 ? from : q >= 1 ? to : `${from}>${to}:${q}`;
      assert.ok(known[side].has(key), `${side}: ${key}`);
    }
  });
});
