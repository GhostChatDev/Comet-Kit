// Cutting a figure out for Photo to 3D: white clothes on white stay, gaps and floor shadows go, and a torn figure is refused.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { cutViews } from "../site/photo3d-cut.js";
import { fill } from "../site/photo3d-build.js";
import { readPicture, smaller } from "../mcp/read_picture.mjs";
import { paper } from "./photo_views_things.mjs";

const cutOf = (p) => cutViews({ width: p.width, height: p.height, data: p.rgba });
const photo = (name) => cutOf(readPicture(fs.readFileSync(new URL(`./photos/${name}.jpg`, import.meta.url))));
/** Is the figure there, at a share of the width and height of the whole picture? */
const at = (cut, x, y) => !cut.back_mask[Math.round(y * cut.height) * cut.width + Math.round(x * cut.width)];
const SKIN = [205, 150, 120], BLUE = [60, 80, 140], SHOE = [50, 40, 35];

/** A flat figure with a shirt of this colour; its feet stand in a soft grey shadow. */
function figure(shirt, { arms = true, shadow = 0.011, back = [255, 255, 255] } = {}) {
  const p = paper(300, 500);
  p.box(0, 0, 300, 500, back);
  if (shadow) for (let k = 0; k < 40; k += 1) p.oval(150, 462, 120 - k * 2, 26 - k * 0.5, back.map((v) => Math.round(v * (1 - k * shadow))));
  for (const s of [-1, 1]) { p.box(150 + s * 34 - 18, 300, 150 + s * 34 + 18, 460, BLUE); p.oval(150 + s * 36, 460, 24, 10, SHOE); }
  p.box(98, 285, 202, 320, BLUE);
  p.box(100, 130, 200, 290, shirt);
  if (arms) for (const s of [-1, 1]) { p.box(150 + s * 64 - 10, 140, 150 + s * 64 + 10, 290, shirt); p.box(150 + s * 50 - 8, 140, 150 + s * 50 + 18, 156, shirt); p.oval(150 + s * 64, 296, 11, 13, SKIN); }
  p.box(138, 105, 162, 134, SKIN); p.oval(150, 75, 36, 42, SKIN);
  return p;
}

test("a figure with a near-white shirt on white keeps its waist, in one piece", () => {
  for (const shirt of [[246, 246, 248], [236, 236, 240], [250, 248, 244]]) {
    const cut = cutOf(figure(shirt)), y = 250 / 500;
    assert.equal(cut.count, 1);
    for (let x = 102; x < 198; x += 4) assert.ok(at(cut, x / 300, y), `waist at ${x}, shirt ${shirt}`);
  }
});

test("the picture of a person in a white top: whole waist, free legs, no floor shadow", () => {
  const cut = photo("figure_white");
  for (const x of [0.42, 0.45, 0.5, 0.55, 0.6]) for (const y of [0.3, 0.4, 0.5]) assert.ok(at(cut, x, y), `top at ${x}, ${y}`);
  for (const [x, y] of [[0.52, 0.7], [0.5, 0.85], [0.47, 0.935], [0.52, 0.93], [0.8, 0.925], [0.2, 0.94]]) assert.ok(!at(cut, x, y), `background at ${x}, ${y}`);
});

test("the same on green, and both wide pictures with three views", () => {
  const green = photo("figure_green");
  assert.ok(at(green, 0.5, 0.45) && !at(green, 0.5, 0.85) && !at(green, 0.52, 0.93));
  for (const name of ["figure_white_views", "figure_green_views"]) {
    const cut = photo(name);
    assert.equal(cut.count, 3, name);
    for (const x of [0.175, 0.825]) { assert.ok(at(cut, x, 0.45), `${name} waist`); assert.ok(!at(cut, x, 0.8), `${name} between the legs`); }
    const tall = [cut.front, cut.side, cut.back].map((b) => b.y1 - b.y0);
    assert.ok(Math.max(...tall) < Math.min(...tall) * 1.03, `${name} heights ${tall}`);
  }
});

test("white cuts out the same figure as green, where nothing is in doubt", () => {
  for (const name of ["figure", "figure_views"]) {
    const [white, green] = ["white", "green"].map((c) => photo(name.replace("figure", `figure_${c}`)).back_mask);
    let both = 0, any = 0;
    white.forEach((b, i) => { both += !b && !green[i]; any += !b || !green[i]; });
    assert.ok(both / any > 0.97, `${name}: ${(both / any).toFixed(4)} the same`);
  }
});

test("a gap between the legs that the feet close is still a gap; a white belly and eyes are not", () => {
  const p = figure([180, 40, 40], { shadow: 0 });
  p.box(120, 452, 180, 470, SHOE);
  p.oval(138, 70, 7, 8, [255, 255, 255]); p.oval(162, 70, 7, 8, [255, 255, 255]); p.oval(150, 215, 34, 44, [255, 255, 255]);
  const cut = cutOf(p);
  assert.ok(!at(cut, 0.5, 400 / 500), "gap");
  assert.ok(at(cut, 138 / 300, 70 / 500) && at(cut, 0.5, 215 / 500), "eyes and belly");
});

test("the white between fingers is no part of the hand", () => {
  for (const [name, spots] of [["figure_white", [[326, 848]]], ["figure_white_views", [[133, 562], [1411, 558]]]]) {
    const cut = photo(name);
    for (const [x, y] of spots) assert.equal(cut.back_mask[y * cut.width + x], 1, `${name} at ${x}, ${y}`);
    // The page makes a big picture smaller first; the cut may not hang on that.
    for (const size of [1400, 1100]) {
      const big = readPicture(fs.readFileSync(new URL(`./photos/${name}.jpg`, import.meta.url))), small = cutOf(smaller(big, size)), k = small.width / big.width;
      for (const [x, y] of spots) assert.equal(small.back_mask[Math.round(y * k) * small.width + Math.round(x * k)], 1, `${name} at ${x}, ${y}, ${size} dots`);
    }
  }
});

test("a narrow wedge of white behind a beard goes, the gap behind a strap too; a white shirt stays", () => {
  const p = figure([150, 80, 50]), white = cutOf(figure([250, 249, 247])), DARK = [40, 42, 60];
  // A beard that comes down beside the neck to a point just over the shoulder, and a strap along the back.
  p.box(118, 92, 142, 112, DARK); for (let y = 112; y < 127; y += 1) p.box(118, y, 130 - Math.round((y - 112) * 0.3), y + 1, DARK);
  p.box(236, 160, 240, 200, DARK); for (const y of [156, 200]) p.box(220, y, 240, y + 5, DARK);
  const cut = cutOf(p); let wedge = 0, strap = 0, shirt = 0;
  for (let y = 114; y < 126; y += 1) for (let x = 131; x < 137; x += 1) wedge += cut.back_mask[y * 300 + x] ? 0 : 1;
  for (let y = 164; y < 196; y += 1) for (let x = 226; x < 235; x += 1) strap += cut.back_mask[y * 300 + x] ? 0 : 1;
  for (let y = 170; y < 280; y += 1) for (let x = 110; x < 190; x += 1) shirt += white.back_mask[y * 300 + x];
  assert.equal(shirt, 0, "the shirt is whole"); assert.ok(strap < 12, `${strap} dots of white behind the strap`); assert.ok(wedge < 12, `${wedge} dots of white behind the beard`);
});

test("a grey shadow goes, grey shoes stay", () => {
  const p = figure([180, 40, 40], { shadow: 0.006 });
  for (const s of [-1, 1]) p.oval(150 + s * 36, 460, 24, 10, [150, 150, 152]);
  const cut = cutOf(p);
  assert.ok(at(cut, 114 / 300, 462 / 500) && at(cut, 186 / 300, 462 / 500), "shoes");
  for (const [x, y] of [[150, 462], [60, 462], [240, 462], [114, 480]]) assert.ok(!at(cut, x / 300, y / 500), `shadow at ${x}, ${y}`);
});

test("a shirt of exactly the background colour: refused with a way out, never half a figure", () => {
  assert.throws(() => cutOf(figure([255, 255, 255])), /came loose.*green/);
  assert.throws(() => cutOf(figure([255, 255, 255], { arms: false })), /came loose.*green/);
  // On green the same words would not help.
  assert.throws(() => cutOf(figure([30, 215, 90], { back: [30, 215, 90] })), /came loose.*another/);
});

test("toys on a softly shaded wall are not called torn, and lose their shadow", () => {
  for (const name of ["lamp", "bird", "tree", "mug"]) assert.equal(photo(name).count, 1, name);
  const lamp = photo("lamp");
  assert.ok(at(lamp, 0.5, 0.65) && !at(lamp, 0.8, 0.7), "the pole stays, the shadow goes");
});

test("blocks that come apart are refused too", () => {
  const W = 300, H = 300, cut = cutOf((() => { const p = paper(W, H); p.box(100, 20, 200, 280, BLUE); return p; })());
  for (let y = 140; y < 160; y += 1) for (let x = 0; x < W; x += 1) cut.back_mask[y * W + x] = 1;
  assert.throws(() => fill(cut), /came loose/);
});
