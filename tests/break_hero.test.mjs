// Heroes that lost their boots, trousers or legs, Undo shared by two tabs, and odd words: no page may break on them.
import test from "node:test";
import assert from "node:assert/strict";
import { understand } from "../site/hero-words.js";
import { LOOKS, MORE_LOOKS, dress } from "../site/looks.js";
import { rigFor } from "../site/hero-sheet.js";
import { transformsOf } from "../site/rig.js";
import { ALL_MOVES, movePose, travelOf } from "../site/moves-more.js";
import { MORE_MOVES, speedOf } from "../site/moves-borrowed.js";
import { clayBody, clayMoves } from "../site/clay-make.mjs";
import { createHistory } from "../site/hero-history.js";
import { deviceStore, goodHero } from "../site/hero-store.js";
import { groupsFromWords } from "../site/part-groups.js";
import { CAST, MORE_CAST, heroOf } from "../site/cast.js";

const LESS = ["without trousers", "without boots", "with no legs", "without legs and boots"];
const finite = (value, says) => { for (const v of [value].flat(9)) assert.ok(Number.isFinite(v), `${says}: ${v}`); };

test("a hero without boots, trousers or legs stands on a number in every look and every move", () => {
  for (const [, words] of [...CAST, ...MORE_CAST]) for (const less of LESS) {
    const { hero } = understand(`${words} ${less}`); assert.ok(hero, `${words} ${less}`);
    for (const { id } of [...LOOKS, ...MORE_LOOKS]) {
      const says = `${words} ${less}, ${id}`, rig = rigFor(dress(hero, id));
      finite(rig.joints.map((j) => j.pivot), says);
      for (const s of ["l", "r"]) assert.ok(rig.soles[s].length, says);
      for (const move of ALL_MOVES) {
        finite(travelOf(rig, move.id, 8), says);
        for (const t of [0, 0.3, 0.7]) { const pose = movePose(rig, move.id, t); finite(Object.values(transformsOf(rig, pose)).map(({ m, t: at }) => [m, at]), `${says}, ${move.id}`); assert.ok(Math.abs(pose.root?.dy ?? 0) < 40, `${says}, ${move.id} stays near the ground`); }
      }
      if (words === CAST[0][1]) for (const move of MORE_MOVES) finite(speedOf(rig, move.id), `${says}, ${move.id}`); // slow, so for one hero in every look
    }
  }
});

test("the same heroes in clay: every bone of every move is a number", () => {
  for (const words of ["knight without boots", "wizard with no legs"]) {
    const made = clayBody(understand(words).hero, { net: 2.4 });
    for (const move of clayMoves(made)) { const bad = JSON.stringify(move, (key, v) => (ArrayBuffer.isView(v) ? [...v] : typeof v === "number" && !Number.isFinite(v) ? "BAD" : v)).match(/BAD|null/); assert.equal(bad, null, `${words}, ${move.id}`); }
  }
});

test("Undo: two tabs share one list, and an entry that no page can show is passed over", () => {
  const kept = {}, store = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }, hero = (words) => ({ recipe: heroOf(words), look: "blocks" });
  const a = createHistory(store, goodHero), b = createHistory(store, goodHero);
  a.push(hero("knight")); a.push(hero("ninja")); b.push(hero("robot"));
  assert.equal(b.undo(hero("chef")).recipe.name, "robot_hero"); assert.equal(a.undo(hero("robot")).recipe.name, "ninja_hero"); assert.equal(a.undo(hero("ninja")).recipe.name, "knight_hero"); assert.equal(a.undo(hero("knight")), null);
  for (const bad of [[{}], ["x"], [null], [{ recipe: { name: "x", parts: 4 } }]]) { kept["comet.past"] = JSON.stringify({ past: bad, next: [] }); const h = createHistory(store, goodHero); assert.equal(h.can().undo, false); assert.equal(h.undo(hero("knight")), null); }
  const full = createHistory({ getItem: () => null, setItem: () => { throw new Error("full"); } }, goodHero); full.push(hero("ninja")); assert.equal(full.undo(hero("knight")).recipe.name, "ninja_hero", "it still works where nothing is kept");
  assert.equal(typeof deviceStore, "function");
});

test("splitting by odd words", () => {
  const { groups, unknown } = groupsFromWords(heroOf("knight"), "head, constructor, __proto__, toString");
  assert.deepEqual(groups.map((g) => g.id), ["head", "rest"]); assert.ok(unknown.includes("constructor"));
});
