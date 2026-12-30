// The stage the three hero pages share: one hero, one header, one way to hold it.
// node --test tests/hero_stage.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { readHero, writeHero } from "../site/hero-store.js";
import { addGestures } from "../site/stage-touch.js";
import { heroOf } from "../site/cast.js";

const memory = (entries = {}) => { const m = new Map(Object.entries(entries)); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const page = (name) => fs.readFileSync(new URL(`../site/${name}`, import.meta.url), "utf8");

test("a new visitor gets the knight in blocks; an old Make save opens with its words", () => {
  assert.equal(readHero(memory()).recipe.name, "knight_hero");
  assert.equal(readHero(memory()).look, "blocks");
  const old = readHero(memory({ "comet.hero": JSON.stringify({ words: "green archer", recipe: {} }) }));
  assert.deepEqual([old.recipe.name, old.words], ["archer_hero", "green archer"]);
  assert.equal(readHero(memory({ "comet.hero": "{broken" })).recipe.name, "knight_hero");
});

test("what one page writes, the others read, and the workshop's own save wins", () => {
  const store = memory({ "comet.hero": JSON.stringify({ words: "robot" }) }), recipe = heroOf("pirate");
  writeHero(store, { recipe, start: recipe, look: "voxels", words: "pirate" });
  const read = readHero(store);
  assert.deepEqual([read.recipe.name, read.look, read.words], ["pirate_hero", "voxels", "pirate"]);
  assert.equal(store.m.get("comet.hero"), JSON.stringify({ words: "robot" }), "the old save is left alone");
});

// What the live pages left behind: the workshop kept { v, recipe, start }, Make { words, recipe }.
test("a hero saved on the live Workshop opens in blocks, and the Make words are kept", () => {
  const wizard = heroOf("wizard"), live = JSON.stringify({ v: 1, recipe: wizard, start: wizard });
  const read = readHero(memory({ "comet.workshop": live, "comet.hero": JSON.stringify({ words: "purple wizard with a hat", recipe: {} }) }));
  assert.deepEqual([read.recipe.name, read.look, read.words, read.older], ["wizard_hero", "blocks", "purple wizard with a hat", true]);
  const chosen = JSON.stringify({ v: 1, recipe: wizard, start: wizard, look: "classic" });
  assert.equal(readHero(memory({ "comet.workshop": chosen })).look, "classic", "a chosen Classic stays");
});

function hand({ calm = false } = {}) {
  const canvas = new EventTarget(), seen = { yaw: 0, zoom: 1, home: 0, taps: 0 }, frames = [];
  let time = 1000;
  addGestures(canvas, { turnBy: (y) => { seen.yaw += y; }, zoomBy: (z) => { seen.zoom *= z; }, home: () => { seen.home += 1; }, tap: () => { seen.taps += 1; } },
    { frame: (f) => frames.push(f), cancel: () => { frames.length = 0; }, calm: () => calm, now: () => time });
  const send = (type, x, y = 0, id = 1) => canvas.dispatchEvent(Object.assign(new Event(type), { pointerId: id, clientX: x, clientY: y, button: 0 }));
  const run = () => { let n = 0; while (frames.length && n < 200) { frames.shift()(); n += 1; } return n; };
  return { seen, send, run, wait: (ms) => { time += ms; } };
}

test("a drag turns and glides on a little; with reduced motion it stops at once", () => {
  for (const calm of [false, true]) {
    const h = hand({ calm });
    h.send("pointerdown", 0);
    h.send("pointermove", 40);
    h.send("pointerup", 40);
    const let_go = h.seen.yaw, frames = h.run();
    assert.ok(let_go > 0.3);
    if (calm) assert.equal(frames, 0);
    else assert.ok(frames > 5 && frames < 100 && h.seen.yaw > let_go, `glided ${frames}`);
    assert.equal(h.seen.taps, 0);
  }
});

test("two fingers zoom, a tap picks, a double tap frames the hero again", () => {
  const h = hand();
  h.send("pointerdown", 100, 0, 1);
  h.send("pointerdown", 200, 0, 2);
  h.send("pointermove", 300, 0, 2);
  assert.ok(Math.abs(h.seen.zoom - 2) < 1e-9, `${h.seen.zoom}`);
  h.send("pointerup", 100, 0, 1);
  h.send("pointerup", 300, 0, 2);
  h.wait(1000);
  for (let n = 0; n < 2; n += 1) { h.send("pointerdown", 5); h.send("pointerup", 5); h.wait(100); }
  assert.deepEqual([h.seen.taps, h.seen.home], [1, 1]);
});

test("the three pages have the same header, their own tab lit, and the shared stage", () => {
  const tabs = { "make.html": "Make", "character.html": "Moves", "workshop.html": "Workshop" };
  assert.doesNotMatch(page("character.html"), /character\.js/);
  const heads = Object.entries(tabs).map(([file, tab]) => {
    const html = page(file);
    assert.match(html, /hero-stage\.css/, file);
    assert.match(html, /class="hero-stage[^"]*"/, file);
    const head = html.match(/<header class="hero-head">[\s\S]*?<\/header>/)?.[0];
    assert.ok(head, `${file}: the header`);
    assert.match(head, new RegExp(`aria-current="page">${tab}<`), file);
    return head.replace(' aria-current="page"', "").replace(/\s+/g, " ");
  });
  assert.equal(new Set(heads).size, 1);
});

test("Make says each look in a word, and the game model is a still one of a person's size", async () => {
  const make = page("make.html");
  for (const word of ["Blocks", "Voxels", "Classic", "Surprise"]) assert.ok(make.includes(`>${word}</span>`), word);
  assert.match(make, /does not walk/);
  const { savers } = await import("../site/hero-save.js");
  let asked;
  savers({ cad: { toGlb: (_, options) => { asked = options; } }, parts: () => [] }, heroOf("knight"), heroOf("knight")).glb();
  assert.equal(asked.heightCm, 160);
});

test("Moves names its looks, keeps Save by Pause, and its step buttons are wide enough", () => {
  const moves = page("character.html");
  for (const word of ["Blocks", "Voxels", "Classic"]) assert.ok(moves.includes(`>${word}</span>`), word);
  assert.ok(moves.indexOf('id="save-png"') < moves.indexOf('id="speed"') && moves.indexOf('id="play"') < moves.indexOf('id="save-png"'));
  assert.match(page("make.css"), /#back, #on \{ min-width: 48px; \}/);
});
