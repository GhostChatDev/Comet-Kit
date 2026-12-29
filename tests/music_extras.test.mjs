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
    const bgIdx = b[11];
    const bgOff = 13 + bgIdx * 3;
    assert.deepEqual([b[bgOff], b[bgOff + 1], b[bgOff + 2]], [134, 171, 92], `${name} background color index (${bgIdx}) points to #86ab5c`);
    // Also decode the first frame's corner pixels via LZW and assert they display #86ab5c.
    const w = b.readUInt16LE(6), h = b.readUInt16LE(8);
    let pos = 13 + 3 * (1 << ((b[10] & 7) + 1));
    while (pos < b.length && b[pos] === 0x21) { pos += 2; while (b[pos]) pos += b[pos] + 1; pos += 1; }
    assert.equal(b[pos], 0x2c, `${name} has first image block`);
    const lct = (b[pos + 9] & 0x80) !== 0;
    const tableOff = lct ? pos + 10 : 13;
    const tableSize = lct ? 1 << ((b[pos + 9] & 7) + 1) : 1 << ((b[10] & 7) + 1);
    pos += 10 + (lct ? 3 * tableSize : 0);
    const minCode = b[pos++];
    const data = [];
    while (b[pos]) { const n = b[pos++]; for (let i = 0; i < n; i++) data.push(b[pos++]); }
    const clear = 1 << minCode, eoi = clear + 1;
    let codeSize = minCode + 1, nextCode = eoi + 1, bitPos = 0;
    const readCode = () => {
      let val = 0;
      for (let i = 0; i < codeSize; i++) {
        val |= ((data[bitPos >> 3] >> (bitPos & 7)) & 1) << i;
        bitPos++;
      }
      return val;
    };
    let dict = Array.from({ length: clear }, (_, i) => [i]);
    const pixels = [];
    let prev = null;
    while (bitPos < data.length * 8) {
      const code = readCode();
      if (code === clear) { dict = Array.from({ length: clear }, (_, i) => [i]); codeSize = minCode + 1; nextCode = eoi + 1; prev = null; continue; }
      if (code === eoi) break;
      let entry = code < dict.length ? dict[code] : (prev ? [...prev, prev[0]] : [0]);
      for (const px of entry) pixels.push(px);
      if (prev && nextCode < 4096) {
        dict[nextCode++] = [...prev, entry[0]];
        if (nextCode === (1 << codeSize) && codeSize < 12) codeSize++;
      }
      prev = entry;
      if (pixels.length >= w * h) break;
    }
    for (const [x, y] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) {
      const idx = pixels[y * w + x];
      const off = tableOff + idx * 3;
      assert.deepEqual([b[off], b[off + 1], b[off + 2]], [134, 171, 92], `${name} corner (${x},${y}) displays #86ab5c`);
    }
  }
  const indexHtml = fs.readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
  assert.ok(indexHtml.includes(".gallery-gifs img") && indexHtml.includes("background: #86ab5c;"));
  const galleryHtml = fs.readFileSync(new URL("../site/gallery.html", import.meta.url), "utf8");
  assert.ok(galleryHtml.includes(".card canvas, .card img") && galleryHtml.includes("background: #86ab5c;"));
});

test("jazz has swing, brushed drums, walking bass and 7th chords; retro has arps", () => {
  const jazz = composeMusic({ kind: "music", style: "jazz", mood: "dark", chords: 6, tempo: 100, loop: true, seed: 7 });
  assert.equal(jazz.sections[0].bars, 12, "6-chord loop defaults to 12 bars (multiple of 6)");
  assert.equal(jazz.chords[0].triad.length, 4, "jazz uses 7th chords");
  const offbeatHat = jazz.hat.find((h) => Math.abs((h.time / jazz.beatSec) % 1 - 0.5) > 0.08);
  assert.ok(offbeatHat, "jazz ride/brush pattern has swung off-beat");
  assert.equal(jazz.bass.filter((b) => b.time < jazz.barSec).length, 4, "jazz uses walking quarter-note bass");
  const retro = composeMusic({ kind: "music", style: "retro", mood: "dark", chords: 4, tempo: 110, loop: true, seed: 7 });
  assert.equal(retro.sections[0].bars, 16, "4-chord loop defaults to 16 bars");
  const synth = render({ kind: "music", style: "synthwave", mood: "dark", tempo: 110, length: 4, seed: 7 });
  const retroR = render({ kind: "music", style: "retro", mood: "dark", tempo: 110, length: 4, seed: 7 });
  assert.ok(synth.ok && retroR.ok);
  assert.notDeepEqual(synth.wav, retroR.wav, "retro sounds distinct from synthwave");
});

test("writeInOut falls back when hard links are unsupported and still refuses to overwrite", async (t) => {
  const os = await import("node:os");
  const path = await import("node:path");
  const { writeInOut } = await import("../mcp/tools.mjs");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "comet-nolink-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const origLink = fs.linkSync;
  fs.linkSync = () => { const e = new Error("not supported"); e.code = "EOPNOTSUPP"; throw e; };
  try {
    const a = writeInOut({ outDir: tmp, counter: 1 }, "clip.wav", Buffer.from("first"));
    const b = writeInOut({ outDir: tmp, counter: 2 }, "clip.wav", Buffer.from("second"));
    assert.notEqual(a.path, b.path, "fallback still gives unique names");
    assert.equal(fs.readFileSync(a.path, "utf8"), "first");
    assert.equal(fs.readFileSync(b.path, "utf8"), "second");
  } finally {
    fs.linkSync = origLink;
  }
});
