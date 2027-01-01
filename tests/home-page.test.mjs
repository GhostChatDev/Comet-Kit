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

const html = fs.readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../site/home.css", import.meta.url), "utf8");
const doors = [...html.matchAll(/<a class="door" href="([^"]+)">\s*<img src="([^"]+)" alt="" width="72" height="72" loading="lazy" decoding="async">\s*<span><strong>([^<]+)<\/strong>([^<]+)<\/span>\s*<\/a>/g)].map(([, to, picture, name, words]) => ({ to, picture, name, words: words.trim() }));

test("every tool has one door, in a group that says what it is for", () => {
  const groups = [...html.matchAll(/<section class="group"[\s\S]*?<\/section>/g)].map((m) => ({ name: m[0].match(/<h3[^>]*>([^<]+)</)[1], doors: [...m[0].matchAll(/<strong>([^<]+)</g)].map((d) => d[1]) }));
  assert.deepEqual(groups, [
    { name: "Characters", doors: ["Make a hero", "Moves", "Workshop", "Ready characters", "Painted people", "Pixel people"] },
    { name: "Things and places", doors: ["Furniture and houses", "Backgrounds", "Photo to 3D", "Gallery", "3D from a recipe", "Farm"] },
    { name: "Pictures, sounds and parts", doors: ["Sounds and music", "Pixel art", "Machine parts"] },
  ]);
  assert.equal(doors.length, 15, "each door is whole: a picture, a name, a sentence"); assert.equal(new Set(doors.map((d) => d.to)).size, 15, "no door twice");
  for (const d of doors) { assert.ok(d.words.length > 20 && d.words.length < 95, `${d.name}: ${d.words}`); assert.match(d.words, /\.$/, d.name); }
});

test("every link of the home page leads to a page that is there, every picture too", () => {
  const files = new URL("../", import.meta.url), there = (to) => { const clean = to.replace(/[?#].*$/, ""); return [`site/${clean}`, clean].some((f) => fs.existsSync(new URL(f.replace("./", ""), files))); };
  for (const [, to] of html.matchAll(/(?:href|src|action|srcset)="(\.\/[^"]+)"/g)) assert.ok(there(to), to);
  for (const [, to] of css.matchAll(/url\("?(\.\/[^")]+)"?\)/g)) assert.ok(there(to), to);
});

test("one thing to do: say a hero. The Studio is the second way", () => {
  assert.match(html, /<form[^>]* action="\.\/make\.html"[^>]*>[\s\S]*?<label[^>]*for="say"[\s\S]*?<input[^>]* name="say"[\s\S]*?<button class="main"[^>]*>Make my hero<\/button>/);
  const mains = [...html.matchAll(/class="main"[^>]*>([^<]+)</g)].map((m) => m[1]); assert.deepEqual([...new Set(mains)], ["Make my hero"]);
  assert.match(html, /href="\.\/studio\.html"/); assert.doesNotMatch(html, />\s*Open\s*</, "a button says what it does");
});

test("plain and true words: the price, what is yours, what needs an AI, what it can not do", () => {
  const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  for (const more of [/Free\. No account, nothing to install\./, /yours, also to sell/, /your own AI chat/, /faces, animals/i]) assert.match(text, more);
  assert.doesNotMatch(text, /all-in-one|open source|seamless|powerful/i, "the licence is not an open source one");
  assert.ok((html.match(/<details/g) || []).length >= 5, "five questions"); assert.match(html, /<title>Comet Kit: [^<]{10,55}<\/title>/); assert.match(html, /<meta name="description" content="[^"]{70,165}">/);
});

test("the page is light: one small script that only remembers, pictures below the first screen come later, all with their size", () => {
  assert.deepEqual(html.match(/<script[^>]*>/g), ['<script type="module" src="./home.js">']); const js = fs.readFileSync(new URL("../site/home.js", import.meta.url), "utf8"); assert.ok(js.length < 1500, `${js.length} letters of script`); assert.doesNotMatch(js, /innerHTML|fetch|import/);
  const pictures = [...html.matchAll(/<img [^>]+>/g)].map((m) => m[0]); assert.ok(pictures.length >= 18);
  for (const p of pictures) assert.match(p, /width="\d+" height="\d+"/, p);
  const all = fs.readdirSync(new URL("../site/assets/home/", import.meta.url)).filter((f) => f !== "share.jpg").reduce((s, f) => s + fs.statSync(new URL(`../site/assets/home/${f}`, import.meta.url)).size, 0); assert.ok(all < 220000, `${all} bytes of pictures`);
  assert.match(css, /prefers-reduced-motion: reduce\) \{[^@]*\.wizard \{ animation: none; \}/);
});
