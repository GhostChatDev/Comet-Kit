// The kit: every kind makes a sound character, the same each time.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { makeRecipe, KINDS } from "../site/smooth/wish.js";
import { checkRecipe } from "../site/smooth/rules.js";
import { makeMeshes } from "../site/smooth/skin.js";
import { roughMeshes } from "../site/smooth/rough.js";

const MUST = ["dragon", "dinosaur", "cat", "dog", "bear", "rabbit", "fox", "knight", "wizard", "ninja", "pirate", "princess", "farmer", "astronaut", "kid", "bird"];

test("all the kinds are there", () => {
  for (const kind of MUST) assert.ok(KINDS.includes(kind), kind);
});

test("a wish gives the same bytes each time, and another seed differs a little", () => {
  for (const kind of KINDS) {
    const one = JSON.stringify(makeRecipe({ kind }));
    assert.equal(JSON.stringify(makeRecipe({ kind })), one, kind);
    assert.notEqual(JSON.stringify(makeRecipe({ kind, seed: 7 })), one, `${kind}: seed`);
  }
  const bytes = () => makeMeshes(makeRecipe({ kind: "fox" })).meshes.map((m) => Buffer.from(m.positions.buffer).toString("base64")).join();
  assert.equal(bytes(), bytes());
});

test("no wish makes it throw or pass a bad recipe on", () => {
  for (const wish of [undefined, null, 5, {}, { kind: "toaster" }, { colours: { main: "red" } }, { head: 1e9, chub: -3, legs: NaN, seed: "x" }, { kind: "cat", hat: "__proto__", wings: 9 }]) {
    assert.deepEqual(checkRecipe(makeRecipe(wish)), [], JSON.stringify(wish));
  }
});

// The best of up to three runs: other work on the machine only ever makes a run longer.
const time = (make, limit = 0) => {
  let best = Infinity;
  for (let i = 0; i < 3 && (i === 0 || best >= limit); i += 1) {
    const start = performance.now();
    make();
    best = Math.min(best, performance.now() - start);
  }
  return best;
};

test("a first mesh in 3 s, a rough one in 1 s", () => {
  // The hand made cat, as dear as any of the kit, takes about 2.6 s on the 4 processor build
  // machine. A slower or busier machine stretches the limits by as much as it stretches that.
  const sample = JSON.parse(fs.readFileSync(new URL("../site/smooth/samples/cat.json", import.meta.url), "utf8"));
  makeMeshes(sample);
  const busy = () => Math.max(1, time(() => makeMeshes(sample)) / 2600);
  const within = (make, limit, label) => {
    // The machine is measured before and after: load comes and goes within seconds.
    const before = busy();
    const took = time(make, limit * before);
    const slow = Math.max(before, took < limit * before ? before : busy());
    assert.ok(took < limit * slow, `${label}: ${took} ms, machine x${slow.toFixed(2)}`);
  };
  for (const kind of KINDS) {
    within(() => makeMeshes(makeRecipe({ kind }), { triangles: 20000 }), 3000, kind);
    within(() => roughMeshes(makeRecipe({ kind }, { rough: true })), 1000, `${kind} rough`);
  }
});
