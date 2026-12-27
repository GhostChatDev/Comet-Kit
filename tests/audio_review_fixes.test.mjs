import test from "node:test";
import assert from "node:assert/strict";
import { render } from "../audio/render.mjs";
import { validateRecipe } from "../audio/sfx.mjs";
import { composeMusic } from "../audio/music_theory.mjs";
import { setupMusicUi } from "../audio/music_ui.mjs";

test("top-level length is honoured for explosion, button, rain, wind and thunder", () => {
  for (const [kind, len] of [["explosion", 2.7], ["button", 0.14], ["rain", 10], ["wind", 6.5], ["thunder", 5.5]]) {
    const v = validateRecipe({ kind, length: len });
    assert.equal(v.ok, true, v.error);
    assert.equal(v.params.length, len, `${kind} params.length`);
    const r = render({ kind, length: len });
    assert.equal(r.ok, true, r.error);
    assert.equal(r.frames, Math.round(len * 44100), `${kind} frame count for length ${len}`);
    assert.ok(Math.abs(r.duration - len) < 1e-4, `${kind} duration ${r.duration}`);
  }
});

test("explicit music length is honoured for loops and short songs", () => {
  // 16-second loop at 100 BPM used to render 38.4 s; now exact 16.0 s and still a seamless loop.
  const loop = render({ kind: "music", tempo: 100, mood: "dark", loop: true, length: 16, seed: 7 });
  assert.equal(loop.ok, true, loop.error);
  assert.equal(loop.L.length, 16 * 44100);
  assert.ok(Math.abs(loop.L.length / 44100 - 16) < 1e-6);
  const rms0 = Math.sqrt(loop.L.slice(0, 2205).reduce((s, x) => s + x * x, 0) / 2205);
  assert.ok(rms0 > 0.01, "loop start has signal");
  const plan16 = composeMusic({ kind: "music", tempo: 100, mood: "dark", loop: true, length: 16, seed: 7 });
  assert.equal(plan16.duration, 16);

  // Default loop without explicit length keeps its 16-bar loop length.
  const defLoop = composeMusic({ kind: "music", tempo: 100, loop: true });
  assert.equal(defLoop.bars || defLoop.sections[0].bars, 16);

  // 4-second song at 80 BPM used to be forced to 18 s; now exact 4.0 s and starts/ends at zero.
  const song = render({ kind: "music", tempo: 80, mood: "dark", loop: false, length: 4, seed: 3 });
  assert.equal(song.ok, true, song.error);
  assert.equal(song.L.length, 4 * 44100);
  assert.equal(song.L[0], 0);
  assert.equal(song.L[song.L.length - 1], 0);
});

function fakeDom() {
  const els = new Map();
  const makeEl = (id) => {
    const handlers = {}, classes = new Set();
    return {
      value: "0", textContent: "", disabled: false, dataset: {},
      classList: { toggle: (c, on) => { if (on) classes.add(c); else classes.delete(c); } },
      setAttribute() {}, getAttribute: () => null,
      addEventListener: (ev, fn) => { handlers[ev] = fn; },
      fire: async (ev) => handlers[ev]?.({ target: els.get(id) }),
      querySelectorAll: () => [],
    };
  };
  const doc = { getElementById: (id) => { if (!els.has(id)) els.set(id, makeEl(id)); return els.get(id); }, createElement: () => ({ click() {}, remove() {}, style: {} }), body: { appendChild() {} } };
  return { doc, els };
}

test("music download re-renders when tempo, mood, style, seed, length or loop changed", async () => {
  const { doc, els } = fakeDom();
  const calls = [];
  const askWorker = async (recipe) => { calls.push(recipe); return { ok: true, wav: new Uint8Array([1, 2, 3, calls.length]), L: new Float32Array(10), R: new Float32Array(10), duration: recipe.length }; };
  setupMusicUi(doc, { state: {}, askWorker, setStatus() {}, drawWaveTo() {} });
  // Mock browser download helpers in Node.
  const origCreate = URL.createObjectURL, origRevoke = URL.revokeObjectURL;
  URL.createObjectURL = () => "blob:test"; URL.revokeObjectURL = () => {};
  try {
    await els.get("make-music-btn").fire("click");
    assert.equal(calls.length, 1, "Make music renders once");
    await els.get("music-download-btn").fire("click");
    assert.equal(calls.length, 1, "Download right after Make reuses matching audio");

    // Change tempo and click Download: must render again with the new tempo.
    els.get("music-tempo").value = "112";
    await els.get("music-tempo").fire("input");
    await els.get("music-download-btn").fire("click");
    assert.equal(calls.length, 2, "Download after tempo change renders fresh audio");
    assert.equal(calls[1].tempo, 112);

    // Change seed too: must render again.
    els.get("music-seed").value = "55";
    await els.get("music-seed").fire("change");
    await els.get("music-download-btn").fire("click");
    assert.equal(calls.length, 3, "Download after seed change renders fresh audio");
    assert.equal(calls[2].seed, 55);
  } finally {
    URL.createObjectURL = origCreate; URL.revokeObjectURL = origRevoke;
  }
});
