// What the Photo to 3D page says: the words for the image app, and honest words about what one picture can do.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { cutViews } from "../site/photo3d-cut.js";
import { paper } from "./photo_views_things.mjs";

const page = fs.readFileSync(new URL("../site/photo3d.html", import.meta.url), "utf8"), words = /<textarea id="words"[^>]*>([^<]*)</.exec(page)[1];

test("the words for the image app ask for what the page can cut out", () => {
  assert.match(words, /plain bright green background/); assert.doesNotMatch(words, /white background/);
  assert.match(words, /green[^.]*(use|then)[^.]*bright (pink|magenta|blue)/i, "another colour for a green figure");
  assert.match(words, /arms[^.]*away from the body/); assert.match(words, /nothing in the hands/);
  for (const more of [/from the front/, /left side/, /from the back/, /no shadows/, /clear space/]) assert.match(words, more);
});

test("the page is honest: toys and simple things; three views are the main way, one picture is only a try", () => {
  const text = page.slice(page.indexOf("<main>"), page.indexOf("</main>")).replace(/<textarea[\s\S]*?<\/textarea>/, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  assert.ok(text.includes("Good for toys and simple things. For people and characters, one picture is not enough."), text);
  assert.ok(text.indexOf("three views") < text.indexOf("Only one picture?"), "the main way comes first"); assert.match(text, /Only one picture\?[^?]*only a try/);
  assert.doesNotMatch(text, /For characters and toys|also works/); assert.doesNotMatch(page, /content="Turn a picture of a character/);
  assert.match(fs.readFileSync(new URL("../site/photo3d.js", import.meta.url), "utf8"), /Only a try, from one picture/);
});

test("the other colour the words name cuts out a green figure whole, in three views", () => {
  const p = paper(600, 260); p.box(0, 0, 600, 260, [255, 0, 200]);
  for (const x of [100, 300, 500]) { p.oval(x, 50, 24, 28, [60, 170, 70]); p.box(x - 30, 76, x + 30, 160, [40, 190, 60]); for (const s of [-1, 1]) p.box(x + s * 16 - 10, 158, x + s * 16 + 10, 240, [30, 110, 50]); }
  const cut = cutViews({ width: 600, height: 260, data: p.rgba }); let wrong = 0;
  assert.equal(cut.count, 3); for (let y = 80; y < 155; y += 1) for (let x = 75; x < 125; x += 1) wrong += cut.back_mask[y * 600 + x]; assert.equal(wrong, 0); assert.equal(cut.back_mask[200 * 600 + 100], 1, "free between the legs");
});
