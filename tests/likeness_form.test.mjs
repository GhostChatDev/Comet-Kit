// The form of a figure drawn after a picture: what is filled in is checked, guesses are named, and the wardrobe says what it lacks.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { checkForm } from "../likeness/form.mjs";

const file = new URL("../likeness/figures/wanderer.json", import.meta.url), form = () => JSON.parse(fs.readFileSync(file, "utf8"));
const only = { trousers: ["baggy"], coat: ["wrap"] };

test("the man with the beard: his form is sound, and every guess is named", () => {
  const got = checkForm(form());
  assert.deepEqual(got.problems, []);
  assert.ok(got.guesses.some((g) => /coat.*lining/.test(g)), got.guesses.join("; "));
  assert.ok(got.notes.some((n) => /sleeve/.test(n)), "where the pictures disagree is said");
});

test("the clothes are written from the inside out", () => {
  const f = form(), kinds = f.clothes.map((c) => c.kind);
  assert.ok(kinds.indexOf("trousers") < kinds.indexOf("coat") && kinds.indexOf("coat") < kinds.indexOf("belt") && kinds.indexOf("belt") < kinds.indexOf("backpack"));
  [f.clothes[5], f.clothes[7]] = [f.clothes[7], f.clothes[5]];
  assert.ok(checkForm(f).problems.some((p) => /belt.*over.*coat/.test(p)));
});

test("what the wardrobe lacks is said in plain words, one sentence each", () => {
  const { missing } = checkForm(form(), { wardrobe: only });
  assert.ok(missing.includes('The wardrobe has no "boots" yet.'), missing.join(" "));
  assert.ok(!missing.some((m) => /coat|trousers/.test(m)));
  const f = form(); f.clothes[1].cut = "flared";
  assert.ok(checkForm(f, { wardrobe: only }).missing.includes('The wardrobe has "trousers", but not cut "flared" yet: it has baggy.'));
});

test("mistakes are named, not swallowed", () => {
  const wrong = (change) => { const f = form(); change(f); return checkForm(f).problems.join(" "); };
  assert.match(wrong((f) => { f.build = "giant"; }), /build "giant".*man, woman, sturdy, broad/);
  assert.match(wrong((f) => { f.skin.colour = "brown"; }), /skin.*colour.*#rrggbb/);
  assert.match(wrong((f) => { f.clothes[5].to = 0.95; }), /coat.*"to".*below "from"/);
  assert.match(wrong((f) => { f.clothes[0].matrial = "x"; }), /leg wraps.*"matrial" is not a word of the form/);
  assert.match(wrong((f) => { f.height = 9; }), /height/);
  assert.match(wrong((f) => { f.clothes[4].guess = ["heel"]; }), /boots.*guess.*heel/);
  assert.match(checkForm(null).problems.join(" "), /form/);
  assert.match(wrong((f) => { f.clothes = [null]; }), /clothes/);
});
