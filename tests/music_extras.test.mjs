// Tests for the new music options: 6 chords, jazz/retro styles, lofi/chill/heroic/tense moods,
// plus UI checks that Sounds no longer shows Save as GIF and gallery tiles share one green background.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { render } from "../audio/render.mjs";
import { validateRecipe } from "../audio/sfx.mjs";
import { composeMusic, MOODS, NEW_MOODS, STYLE_NAMES } from "../audio/music_theory.mjs";
import { setupMusicUi } from "../audio/music_ui.mjs";

test("new styles (jazz, retro) and moods (lofi, chill, heroic, tense) render cleanly", () => {
  assert.deepEqual(STYLE_NAMES, ["synthwave", "outrun", "dreamwave", "chiptune", "jazz", "retro"]);
  assert.deepEqual(NEW_MOODS, ["lofi", "chill", "heroic", "tense"]);
  for (const style of ["jazz", "retro"]) {
    const r = render({ kind: "music", style, mood: "dark", tempo: 100, length: 8, seed: 5 });
    assert.equal(r.ok, true, r.error);
    assert.ok(r.wav.length > 44);
    assert.ok(r.L.some((v) => Math.abs(v) > 0.05), `${style} is audible`);
  }
  for (const mood of NEW_MOODS) {
    assert.ok(MOODS[mood], `${mood} defined`);
    const r = render({ kind: "music", style: "synthwave", mood, tempo: 96, length: 8, seed: 9 });
    assert.equal(r.ok, true, r.error);
    assert.ok(r.L.some((v) => Math.abs(v) > 0.05), `${mood} is audible`);
  }
  const jazzLofi = render({ kind: "music", style: "jazz", mood: "lofi", tempo: 92, chords: 6, length: 12, seed: 3 });
  assert.equal(jazzLofi.ok, true, jazzLofi.error);
  assert.equal(jazzLofi.plan.chords.length, 6);
});

test("chords option supports 4 and 6 chords and rejects other numbers", () => {
  assert.equal(validateRecipe({ kind: "music", chords: 4 }).ok, true);
  assert.equal(validateRecipe({ kind: "music", chords: 6 }).ok, true);
  assert.equal(validateRecipe({ kind: "music", chords: 5 }).ok, false);
  const p6 = composeMusic({ kind: "music", style: "jazz", mood: "lofi", chords: 6, tempo: 96, length: 24, seed: 11 });
  assert.equal(p6.chords.length, 6);
  const p4 = composeMusic({ kind: "music", style: "synthwave", mood: "dark", tempo: 104, length: 16, seed: 11 });
  assert.equal(p4.chords.length, 4);
});

test("Sounds page removes Save as GIF and lists new styles, moods and 6-chord toggle", () => {
  const html = fs.readFileSync(new URL("../audio/index.html", import.meta.url), "utf8");
  assert.ok(!html.includes("save-gif-btn"), "Save as GIF button removed");
  assert.ok(!html.includes("Save as GIF"), "Save as GIF label removed");
  assert.ok(!html.includes("GIF is off"), "GIF is off caption removed");
  for (const s of ["synthwave", "outrun", "dreamwave", "chiptune", "jazz", "retro"]) {
    assert.ok(html.includes(`data-style="${s}"`), `style button ${s} present`);
  }
  for (const m of ["dark", "neon", "melancholy", "driving", "lofi", "chill", "heroic", "tense"]) {
    assert.ok(html.includes(`data-mood="${m}"`), `mood button ${m} present`);
  }
  assert.ok(html.includes('data-chords="6"'), "6 chords toggle present");
});

test("home page upgrades turning GIFs to smooth live 60 Hz canvases", () => {
  const js = fs.readFileSync(new URL("../site/home.js", import.meta.url), "utf8");
  assert.ok(js.includes("requestAnimationFrame"), "live rAF loop present");
  assert.ok(js.includes("steps: 128"), "128 turn steps for smooth turning");
  assert.ok(js.includes("#86ab5c"), "matching green background on live turn canvases");
  assert.ok(js.includes("prefers-reduced-motion"), "respects reduced motion");
  const lit = fs.readFileSync(new URL("../site/lit.js", import.meta.url), "utf8");
  assert.match(lit, /const STEPS = 256;/, "shared default drawLit keeps full 256-step resolution");
});

test("music UI passes chords: 6 when selected", async () => {
  const els = new Map();
  const makeBtn = (dataset = {}) => {
    const handlers = {};
    return {
      dataset, textContent: "", disabled: false,
      classList: { toggle() {} }, setAttribute() {},
      addEventListener: (ev, fn) => { handlers[ev] = fn; },
      fire: (ev) => handlers[ev]?.({ target: {} }),
    };
  };
  const b4 = makeBtn({ chords: "4" }), b6 = makeBtn({ chords: "6" });
  const getEl = (id) => {
    if (!els.has(id)) {
      els.set(id, {
        ...makeBtn(),
        querySelectorAll: () => (id === "chords-group" ? [b4, b6] : []),
      });
    }
    return els.get(id);
  };
  const doc = { getElementById: getEl, createElement: () => ({ click() {}, remove() {} }), body: { appendChild() {} } };
  const calls = [];
  setupMusicUi(doc, { state: {}, askWorker: async (r) => { calls.push(r); return { ok: false, error: "stop" }; }, setStatus() {}, drawWaveTo() {} });
  b6.fire("click");
  await getEl("make-music-btn").fire("click");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].chords, 6);
});

test("all home-page GIF tiles share the exact #86ab5c green background", () => {
  for (const name of ["barn.gif", "barn_small.gif", "chest.gif", "house.gif", "lighthouse.gif", "shed.gif", "tractor.gif", "tree.gif", "well.gif", "windmill.gif"]) {
    const b = fs.readFileSync(new URL(`../site/assets/gifs/${name}`, import.meta.url));
    const gct = (b[10] & 0x80) !== 0;
    assert.ok(gct, `${name} has global colour table`);
    assert.deepEqual([b[13], b[14], b[15]], [134, 171, 92], `${name} background matches #86ab5c`);
  }
  const indexHtml = fs.readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
  assert.ok(indexHtml.includes(".gallery-gifs img") && indexHtml.includes("background: #86ab5c;"));
  const galleryHtml = fs.readFileSync(new URL("../site/gallery.html", import.meta.url), "utf8");
  assert.ok(galleryHtml.includes(".card canvas, .card img") && galleryHtml.includes("background: #86ab5c;"));
});
