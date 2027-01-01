// What the other studios let an AI design, and the hand-off of its answer.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { heroGuide, LOOKS, paintedGuide, readHeroAnswer, readPainted, readSprite, spriteGuide } from "../site/ai-guides.js";
import { personGuide } from "../site/facet/person-guide.js";
import { parseAIAnswer } from "../site/ai-handoff.js";
import { WORDS, readRecipe, writeRecipe } from "../painted/people/recipe.js";
import { lookOf } from "../site/looks.js";

const dir = new URL("../pixel/people/sprites-new/", import.meta.url), cast = JSON.parse(fs.readFileSync(new URL("index.json", dir))).people.map((p) => p.name);
const parts = new Map(cast.map((n) => [n, Object.fromEntries(JSON.parse(fs.readFileSync(new URL(`${n}.json`, dir))).parts.map((p) => [p.name, p.colour]))]));
const baker = readRecipe("who: the baker\nage: 40\nhair: #6b4326, messy\napron: #ffffff");

test("an instruction pasted back is not taken for an answer, and an answer after it is", () => {
  for (const guide of [personGuide(), spriteGuide("knight", parts), paintedGuide(WORDS, writeRecipe(baker)), heroGuide("red ninja")]) {
    const sent = `${guide}\n\nMake: a test`;
    assert.equal(parseAIAnswer(sent).reason, "instruction", guide.slice(0, 60));
    assert.deepEqual(parseAIAnswer(`${sent}\n{"kind":"x"}`).recipe, { kind: "x" });
  }
});
test("Sprite Studio: only colours that person has", () => {
  const known = (who) => (parts.has(who) ? Object.keys(parts.get(who)) : null), text = spriteGuide("knight", parts);
  for (const [name, own] of parts) for (const n of [name, ...Object.keys(own)]) assert.ok(text.includes(n), n);
  const got = readSprite({ kind: "sprite", who: "knight", colours: { blue: "#10131F", gold: "gold", wings: "#ffffff" } }, known);
  assert.deepEqual(got.colours, { blue: "#10131f" }); assert.equal(got.warnings.length, 2);
  for (const bad of [null, [], { kind: "sprite" }, { kind: "sprite", who: "toString" }, { kind: "hero" }]) assert.ok(readSprite(bad, known).problem);
});
test("Painted people: every word is told, and the answer becomes their own recipe", () => {
  const text = paintedGuide(WORDS, writeRecipe(baker));
  for (const [w, [, , styles = [], beside = []]] of Object.entries(WORDS)) for (const word of [w, ...styles, ...beside]) assert.ok(text.includes(word), word);
  const got = readPainted({ kind: "painted", who: "a shy gardener", age: 61, skin: ["#e8b18a"], hair: ["#dddddd", "bun"], hat: ["#d8b060", "cap"], eyes: "#4f6b3a", item: ["rocket"], scarf: null }), r = readRecipe(got.text);
  assert.equal(r.who, "a shy gardener"); assert.equal(r.age, 61); assert.equal(r.hair.style, "bun"); assert.equal(r.hat.colour, "#d8b060"); assert.ok(!r.scarf.on);
  assert.equal(r.warnings.length, 1); assert.match(r.warnings[0], /rocket/);
  assert.ok(readPainted({ kind: "painted", who: "x\nage: 9" }).text.split("\n").length === 1, "a line can not be smuggled in");
  for (const bad of [null, [], "x", { kind: "hero" }]) assert.ok(readPainted(bad).problem);
});
test("Make: words, a look and free colours", () => {
  const got = readHeroAnswer({ kind: "hero", words: "knight with a cape", look: "lowpoly", colours: { cape: "#123456", staff: "#ffffff", nose: "#ffffff" } });
  assert.ok(got.hero && got.look === "lowpoly"); assert.ok(JSON.stringify(got.hero).includes("#123456")); assert.equal(got.warnings.length, 2);
  const html = fs.readFileSync(new URL("../site/make.html", import.meta.url), "utf8");
  assert.deepEqual([...html.matchAll(/data-look="(\w+)"/g)].map((m) => m[1]).sort(), [...LOOKS].sort(), "the looks an AI may name are those on the page"); assert.ok(LOOKS.every((l) => lookOf(l)));
  for (const bad of [null, {}, { kind: "hero" }, { kind: "hero", words: "zzz" }]) assert.ok(readHeroAnswer(bad).problem);
});
