// A mouth is drawn on a soft dent of the head: nothing is cut and no tube is laid round it.
import test from "node:test";
import assert from "node:assert/strict";
import { checkRecipe } from "../site/smooth/rules.js";
import { makeMeshes } from "../site/smooth/skin.js";
import { addPictures } from "../site/smooth/dress.js";
import { makeField } from "../site/smooth/field.js";
import { expandFace } from "../site/smooth/eyes.js";
import { drawMouth, MOODS } from "../site/smooth/mouth.js";
import { toGlb } from "../site/smooth/file.js";
import { small, openEdges, pieces } from "./smooth_helpers.mjs";

const mouth = (more = {}) => ({ mesh: "body", at: [0, 0.7, 0.4], w: 0.14, h: 0.1, mood: "big smile", teeth: 1, ...more });
const recipe = (more) => ({ ...small(), colours: { skin: "#1f6fb0", light: "#f2d59b" }, mouths: [mouth(more)] });
const LINEAR = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const SKIN = [0.014, 0.16, 0.43];

/** What a mouth paints over plain skin, on a flat grid across it. */
function picture(more, side = 80) {
  const draw = drawMouth(mouth(more), LINEAR), out = [];
  for (let j = 0; j < side; j += 1) {
    for (let i = 0; i < side; i += 1) {
      const u = -1.2 + (2.4 * i) / (side - 1), v = 0.6 - (1.8 * j) / (side - 1);
      const rgb = [...SKIN];
      draw(u * 0.14, 0.7 + v * 0.14, 0.4, rgb, 0.14 / 60);
      out.push({ u, v, rgb });
    }
  }
  return out;
}

test("open: a dark warm inside, teeth above, a tongue below with a lighter middle", () => {
  const all = picture({});
  const inside = all.filter(({ rgb: [r, g, b] }) => r < 0.15 && r > g * 3 && r > b * 3);
  const teeth = all.filter(({ rgb }) => rgb.every((c) => c > 0.45));
  const tongue = all.filter(({ rgb: [r, g] }) => r > 0.4 && g < 0.45 && r > g * 2);
  assert.ok(inside.length > 100 && teeth.length > 40 && tongue.length > 60, `${inside.length} ${teeth.length} ${tongue.length}`);
  const mean = (list) => list.reduce((s, p) => s + p.v, 0) / list.length;
  assert.ok(mean(teeth) > mean(tongue) + 0.15);
  const middle = tongue.filter((p) => Math.abs(p.u) < 0.15), side = tongue.filter((p) => Math.abs(p.u) > 0.35);
  const red = (list) => list.reduce((s, p) => s + p.rgb[0], 0) / list.length;
  assert.ok(red(middle) > red(side));
});

test("fangs sit in the lip with no red strip beside them", () => {
  const red = ({ rgb: [r, g, b] }) => r > 0.2 && r < 0.7 && g < r * 0.4 && b < r * 0.6;
  const upper = (more) => picture({ teeth: 0, tongue: "#000000", ...more }).filter((p) => p.v > -0.2 && red(p)).length;
  assert.equal(upper({ fangs: true }), upper({}));
});

test("an open mouth has a lower lip that stands out and catches the light", () => {
  const bare = makeField(small()).mesh("body").distance, made = makeField(expandFace(recipe()).recipe).mesh("body").distance;
  const front = (d, y) => { let z = 0.7; while (d(0, y, z) > 0) z -= 0.0005; return z; };
  // Just under the opening, which ends about 0.11 under the middle of the mouth.
  assert.ok(front(made, 0.572) - front(bare, 0.572) > 0.004, `${front(made, 0.572) - front(bare, 0.572)}`);
  const lit = picture({ teeth: 0 }).filter((p) => Math.abs(p.u) < 0.2 && p.v < -0.7 && p.v > -1.1 && p.rgb[2] > SKIN[2] + 0.02);
  assert.ok(lit.length > 3, `${lit.length}`);
});

test("fangs are two pale points; two rows of teeth show below as well", () => {
  const pale = (p) => p.rgb.every((c) => c > 0.45);
  assert.equal(picture({ teeth: 0 }).filter(pale).length, 0);
  const fangs = picture({ teeth: 0, fangs: true }).filter(pale);
  assert.ok(fangs.length > 10 && fangs.every((p) => Math.abs(Math.abs(p.u) - 0.55) < 0.2), `${fangs.length}`);
  assert.ok(picture({ teeth: 2 }).filter(pale).length > picture({ teeth: 1 }).filter(pale).length * 1.4);
});

test("a thin lip shade in a darker skin tone round it, and plain skin beyond", () => {
  for (const { u, v, rgb } of picture({ mood: "smile" })) {
    if (Math.abs(u) > 1.15 || v > 0.55 || v < -0.6) assert.deepEqual(rgb, SKIN);
    if (rgb[2] < SKIN[2] - 0.02) assert.ok(rgb[0] <= SKIN[0] + 0.01, "a darker skin, not a red tube");
  }
});

test("each mood has its own mouth, and a smile bends up where a sad one bends down", () => {
  assert.deepEqual(MOODS, ["calm", "smile", "big smile", "sad", "angry", "surprised", "sleepy"]);
  for (const shape of [undefined, "cat"]) {
    const drawn = new Set(MOODS.map((mood) => JSON.stringify(picture({ mood, shape, teeth: 0 }, 40))));
    assert.equal(drawn.size, MOODS.length, `${shape}`);
  }
  const corner = (mood) => {
    const line = picture({ mood }).filter((p) => p.rgb[2] < 0.15), mean = (list) => list.reduce((s, p) => s + p.v, 0) / list.length;
    return mean(line.filter((p) => Math.abs(p.u) > 0.75)) - mean(line.filter((p) => Math.abs(p.u) < 0.25));
  };
  assert.ok(corner("smile") > 0.12 && corner("sad") < -0.12, `${corner("smile")} ${corner("sad")}`);
});

test("the head stays one closed form with a soft dent: no hole, no bead, no broken light", () => {
  const made = makeMeshes(recipe(), { triangles: 8000 });
  assert.deepEqual(made.meshes.map((m) => m.name), ["body"]);
  const body = made.meshes[0], full = expandFace(recipe()).recipe;
  assert.equal(openEdges(body.indices), 0);
  assert.equal(pieces(body.indices, body.positions.length / 3).length, 1);
  const before = makeField(small()).mesh("body").distance, after = makeField(full).mesh("body").distance;
  let z = 0.6;
  while (after(0, 0.66, z) > 0) z -= 0.001;
  assert.ok(before(0, 0.66, z) < -0.01 && before(0, 0.66, z) > -0.04, `${before(0, 0.66, z)} deep`);
  let worst = 1, jump = 0;
  for (let f = 0; f < body.indices.length; f += 1) {
    const a = body.indices[f], b = body.indices[f - (f % 3) + ((f + 1) % 3)];
    const p = body.positions.subarray(a * 3, a * 3 + 3);
    if (Math.hypot(p[0], p[1] - 0.66, p[2] - 0.38) > 0.16) continue;
    worst = Math.min(worst, [0, 1, 2].reduce((s, k) => s + body.normals[a * 3 + k] * body.normals[b * 3 + k], 0));
    jump = Math.max(jump, Math.abs(body.colours[a * 3 + 2] - body.colours[b * 3 + 2]));
  }
  assert.ok(worst > 0.8, `normals turn ${worst}`);
  assert.ok(jump < 0.08, `shade jumps ${jump}`);
});

/** Texels of the colour picture across a mouth of half width w at `at`. */
function across(made, shown, { at, w }) {
  const m = shown.meshes.find((x) => x.name === "body");
  let uv = 0, world = 0;
  for (let f = 0; f < m.indices.length; f += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => m.indices[f + k]);
    const p = m.positions.subarray(a * 3, a * 3 + 3);
    if (Math.abs(p[0] - at[0]) > w || Math.abs(p[1] - at[1]) > w * 0.6 || p[2] < at[2] - w) continue;
    const u = [0, 1, 2].map((k) => m.positions[b * 3 + k] - p[k]), v = [0, 1, 2].map((k) => m.positions[c * 3 + k] - p[k]);
    world += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
    uv += Math.abs((m.uv[b * 2] - m.uv[a * 2]) * (m.uv[c * 2 + 1] - m.uv[a * 2 + 1]) - (m.uv[c * 2] - m.uv[a * 2]) * (m.uv[b * 2 + 1] - m.uv[a * 2 + 1])) / 2;
  }
  return Math.sqrt(uv / world) * shown.size * 2 * w;
}

test("the picture is dense at the mouth, stays small and is the same each time", async () => {
  const r = recipe(), made = makeMeshes(r, { triangles: 8000 }), shown = addPictures(r, made);
  assert.ok(across(made, shown, r.mouths[0]) >= 90, `${across(made, shown, r.mouths[0])} texels`);
  const glb = await toGlb(shown, made.bones);
  assert.ok(glb.length < 1.5e6, `${glb.length}`);
  assert.deepEqual(await toGlb(addPictures(r, made), made.bones), glb);
});

test("faulty mouths are refused in plain sentences", () => {
  assert.deepEqual(checkRecipe(recipe()), []);
  const faults = (more) => checkRecipe(recipe(more)).join("\n");
  assert.match(faults({ w: NaN }), /mouth 1: w/);
  assert.match(faults({ h: 0 }), /mouth 1: h/);
  assert.match(faults({ at: [0, 1] }), /mouth 1: at/);
  assert.match(faults({ mood: "evil" }), /mouth 1: mood/);
  assert.match(faults({ mesh: "none" }), /mouth 1/);
  assert.match(faults({ teeth: 9 }), /teeth/);
  assert.match(faults({ lip: "nothing" }), /lip/);
  assert.match(faults({ run: 1 }), /unknown key 'run'/);
  assert.match(checkRecipe({ ...small(), mouths: 4 }).join(), /mouths/);
});
