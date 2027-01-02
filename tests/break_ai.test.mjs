// When the AI of the create page fails, hangs or breaks off: nothing that was paid for is lost, and the limit counts.   node --test tests/break_ai.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../site/create/agent.js";
import { openRouter } from "../site/create/openrouter.js";
import { versions } from "../site/create/versions.js";
import { validateRecipe } from "../audio/sfx.mjs";
import { findPixelProblems } from "../pixel/rules.mjs";

const PLATE = (d) => ({ kind: "part", name: "plate", parts: [{ name: "plate", shape: "box", size: [60, 30, 5] }, { name: "hole", shape: "hole", d, at: [0, 0, 5] }] }), plan = [{ says: "a hole of 6 mm", fact: "hole 6", want: 1 }];
const actor = (...left) => async () => { const one = left.shift(); if (one instanceof Error) throw one; return { text: JSON.stringify(one), cost: 0.01 }; };

test("the AI fails after something was built: that stays, and is not called finished", async () => {
  const atLook = await create("a plate", { only: "part", ask: actor({ plan, recipe: PLATE(6) }, new Error("Too many requests")), look: async () => ["data:,"] });
  assert.ok(atLook.made, atLook.stop); assert.equal(atLook.recipe.parts[1].d, 6); assert.equal(atLook.done, false); assert.match(atLook.opinion, /Too many requests/);
  const atMending = await create("a plate", { only: "part", ask: actor({ plan, recipe: PLATE(5) }, new Error("No money left")) }); assert.equal(atMending.recipe.parts[1].d, 5); assert.equal(atMending.done, false); assert.match(atMending.opinion, /No money left/);
  await assert.rejects(create("a plate", { only: "part", ask: actor(new Error("No money left")) }), /No money left/);
});

const list = { data: [{ id: "anthropic/claude-sonnet-5.6", pricing: { prompt: "0.000002", completion: "0.00001" } }] }, order = { system: "s", text: "t", most: 4000 }, reply = (json) => ({ ok: true, status: 200, json });
const withAnswer = (json, more) => { let sent = 0; const ai = openRouter({ fetcher: async (url) => (url.endsWith("/models") ? reply(async () => list) : (sent += 1, reply(json))), ...more }); ai.setKey("k"); ai.setLimit(0.1); return { ai, count: () => sent }; };

test("an answer that breaks off is counted, so the limit stops the next one", async () => {
  for (const json of [async () => { throw new SyntaxError("Unterminated string in JSON"); }, async () => null]) {
    const { ai, count } = withAnswer(json); for (let i = 0; i < 10; i += 1) await assert.rejects(ai.ask(order), /broke off|limit/); assert.ok(count() < 4, `${count()} were sent`); assert.ok(ai.spent > 0 && ai.spent <= 0.1);
  }
  const { ai } = withAnswer(async () => ({ choices: [], usage: { cost: -5 } })); await ai.ask(order); assert.ok(ai.spent > 0);
});

test("a request that hangs ends with Stop, and by itself after a while", { timeout: 10000 }, async () => {
  const never = () => new Promise(() => {}), stop = new AbortController(), first = withAnswer(never).ai, job = first.ask({ ...order, signal: stop.signal });
  setTimeout(() => stop.abort(new Error("Stopped.")), 30); await assert.rejects(job, /Stopped/); assert.ok(first.spent > 0, "it may have been paid for"); await assert.rejects(withAnswer(never, { patience: 50 }).ai.ask(order), /too long/);
});

test("a changed plan line is kept with its version", () => {
  const box = new Map(), store = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) }, all = versions(store), one = all.add({ id: "part", recipe: PLATE(6), plan });
  all.mend({ ...one, plan: [{ ...plan[0], want: 2 }] }); assert.equal(all.all[0].plan[0].want, 2); assert.equal(versions(store).all[0].plan[0].want, 2);
});

test("words that every object knows are no kinds and no shapes", () => {
  for (const kind of ["constructor", "toString", "__proto__"]) { assert.match(validateRecipe({ kind }).error, /"kind" must be one of/); assert.match(findPixelProblems({ kind: "pixel", name: "a", size: [8, 8], palette: {}, parts: [{ name: "a", shape: kind }] }).join(), /"shape" must be one of/); }
  assert.equal(validateRecipe({ kind: "sword", constructor: 1 }).ok, false);
});
