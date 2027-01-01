// Every tool page starts the same way: one Comet Kit button home, then the page's name.
//   node --test tests/headers.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const PAGES = ["3d", "backgrounds", "build", "create", "detailed-3d", "farm", "gallery", "models", "myfarm", "library", "painted", "things", "parts", "phaser", "pixel", "sprites", "sprite-studio", "studio"].map((n) => `site/${n}.html`)
  .concat(["index", "templates", "pick"].map((n) => `audio/${n}.html`));

test("each tool page has the same header and home button", () => {
  for (const page of PAGES) {
    const html = read(page), up = page.startsWith("audio/") ? "../" : "./";
    const home = `<div class="hero-head"><a class="home" href="${up}index.html">Comet Kit</a><h1>`;
    const studio = `<header class="hero-head"><a class="home" href="${up}index.html">Comet Kit</a><h1>`;
    assert.ok(html.includes(home) || html.includes(studio), `${page}: header`);
    assert.equal((html.match(/<h1/g) || []).length, 1, page);
    assert.doesNotMatch(html, />\s*(Back to [^<]*|Back|Home|All tools|All Comet Kit tools)\s*<\/a>/, `${page}: another way home`);
  }
  assert.match(read("site/comet.css"), /\.hero-head \.home \{/);
});

test("the start page leads first to the three hero pages and the Studio", () => {
  const html = read("site/index.html");
  const nav = html.match(/<nav class="start"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual([...nav.matchAll(/href="\.\/(\w+)\.html"/g)].map((m) => m[1]), ["make", "character", "workshop", "studio"]);
  for (const name of ["Make a hero", "Make it move", "Take it apart", "Studio"]) assert.ok(nav.includes(`<strong>${name}</strong>`), name);
});
