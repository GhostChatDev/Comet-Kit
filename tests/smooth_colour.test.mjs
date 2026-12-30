// Blush is a warm glow that never turns grey, violet or brown, whatever the skin.
import test from "node:test";
import assert from "node:assert/strict";
import { warmGlow, toLab } from "../site/smooth/colour.js";

const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const chroma = (c) => Math.hypot(c[1], c[2]);
const hue = (c) => ((Math.atan2(c[2], c[1]) * 180) / Math.PI + 360) % 360;
const SKINS = ["#f6c29b", "#c68863", "#8a5a3c", "#4a2c1c", "#2fa6a4", "#2f7fd6", "#6fae4a", "#f59a3f", "#f2e06a", "#c9a0dc", "#f4f4f4", "#e0503c"];

test("on every skin the glow keeps its colour, is never darker and never turns violet", () => {
  const pink = linear("#f9746a");
  for (const skin of SKINS) {
    const from = toLab(linear(skin));
    let before = linear(skin);
    for (let a = 0; a <= 1.0001; a += 0.05) {
      const made = warmGlow(linear(skin), pink, a), lab = toLab(made);
      assert.ok(chroma(lab) >= Math.min(chroma(from), chroma(toLab(pink))) * 0.9, `${skin} ${a}: grey ${chroma(lab)}`);
      assert.ok(lab[0] >= Math.min(from[0], toLab(pink)[0]) - 0.01, `${skin} ${a}: darker ${lab[0]} < ${from[0]}`);
      if (chroma(lab) > 0.03 && !(hue(from) > 260 && hue(from) < 345)) assert.ok(!(hue(lab) > 275 && hue(lab) < 340), `${skin} ${a}: violet ${hue(lab)}`);
      // No edge: a small step of the share is a small step of the colour.
      assert.ok(made.every((v, k) => Math.abs(v - before[k]) < 0.12), `${skin} ${a}: a jump`);
      before = made;
    }
  }
});

test("warm skins turn pink; no share is no change", () => {
  const pink = linear("#f9746a"), skin = linear("#f6c29b");
  assert.deepEqual(warmGlow(skin, pink, 0), skin);
  const full = warmGlow(skin, pink, 1);
  assert.ok(full[0] / full[1] > (skin[0] / skin[1]) * 1.3);
});
