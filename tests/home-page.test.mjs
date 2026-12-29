import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildToolSpecs } from "../mcp/tools.mjs";

const count = buildToolSpecs().length;

test("every page reports the server's real tool count", () => {
  for (const file of ["site/index.html"]) {
    const html = fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    const mentions = html.match(/<span class="tool-count">\d+<\/span>/g) ?? [];
    assert.ok(mentions.length >= 1, `${file} has a marked tool count`);
    for (const mention of mentions) assert.equal(mention, `<span class="tool-count">${count}</span>`);
  }
});

test("the old start pages lead to the one home page", () => {
  const root = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const old = fs.readFileSync(new URL("../site/start.html", import.meta.url), "utf8");
  assert.match(root, /url=\.\/site\/index\.html/);
  assert.match(old, /url=\.\/index\.html/);
});

test("the home page has six named products, one Open each, plus wide Farm and Game sample cards", () => {
  const html = fs.readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
  const cards = [...html.matchAll(/<article class="card(?: farm| sample)?"[\s\S]*?<\/article>/g)].map((m) => m[0]);
  assert.equal(cards.length, 8);
  assert.deepEqual(cards.slice(0, 6).map((card) => card.match(/<h2>(.*?)<\/h2>/)[1]),
    ["Studio", "3D", "Machine parts", "Pixel art", "Sounds", "Gallery"]);
  for (const card of cards) assert.equal((card.match(/class="main-link"/g) ?? []).length, 1);
  for (const card of cards) assert.match(card, /class="main-link"[^>]*>Open<\/a>/);
  assert.match(cards[6], /class="card farm"/);
  assert.match(cards[6], /href="\.\/farm\.html"/);
  assert.match(cards[7], /class="card sample"[\s\S]*<h2>Game sample<\/h2>[\s\S]*href="\.\/sample\.html"/);
  assert.match(cards[5], /href="\.\/gallery\.html"/);
  assert.equal((cards[5].match(/class="lazy-gif"/g) ?? []).length, 4);
  assert.ok(!html.includes("Comet Kit: Studio"));
});

test("the hero and gallery pictures load only near the viewport", () => {
  const html = fs.readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
  assert.equal((html.match(/<img class="[^"]*lazy-gif[^"]*"/g) ?? []).length, 15);
  assert.equal((html.match(/loading="lazy"/g) ?? []).length, 15);
  assert.equal((html.match(/decoding="async"/g) ?? []).length, 15);
  assert.ok(!html.includes("<img class=\"lazy-gif\" src="));
  const script = fs.readFileSync(new URL("../site/home.js", import.meta.url), "utf8");
  assert.match(html, /<script type="module" src="\.\/home\.js"><\/script>/);
  assert.match(script, /new IntersectionObserver/);
  assert.match(script, /rootMargin: "200px"/);
});
