// The exact maker: true round faces, sizes that come from the shape itself, and every new shape against its own sum.
//   node --test tests/mech_exact.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { makePart } from "../mech/report.mjs";
import { loadEngine } from "../mech/engine.mjs";
import { partFromWords } from "../mech/words.mjs";
import { MORE } from "../mech/rules-more.mjs";
import { FORBIDDEN_PATH_KEYS } from "../mcp/tools.mjs";

const PI = Math.PI;
const part = (...parts) => ({ kind: "part", name: "t", parts });
const box = (size, extra = {}) => ({ name: "block", shape: "box", size, ...extra });
const made = async (...parts) => { const r = await makePart(part(...parts)); assert.ok(r.ok, r.problems.join(" | ")); assert.equal(r.maker, "exact", r.warnings.join(" | ")); return r; };
const close = (a, b, far = 0.001) => assert.ok(Math.abs(a - b) <= far, `${a} should be ${b}`);
const problem = async (...parts) => { const r = await makePart(part(...parts)); assert.equal(r.ok, false); return r.problems.join(" | "); };
const json = (url) => JSON.parse(fs.readFileSync(new URL(url, import.meta.url), "utf8"));
const PLATE = part(box([60, 30, 5], { name: "plate", round: 4 }), { name: "boss", shape: "cylinder", d: 20, h: 15 }, { name: "holes", shape: "hole", d: 5.5, at: [-20, 0, 5], repeat: { count: 2, step: [40, 0, 0] } });

test("the plate: 11835.337 mm3, and the STEP holds true cylinders that open again the same", async () => {
  const r = await makePart(PLATE, { files: true });
  assert.ok(r.ok && r.maker === "exact" && !r.warnings.length, JSON.stringify(r.warnings));
  close(r.measured.volumeMm3, 11835.337); assert.deepEqual(r.size, [60, 30, 15]);
  assert.deepEqual(r.measured.holes, [{ d: 5.5, count: 2 }]); assert.deepEqual(r.measured.posts, [{ d: 20, count: 1 }]); assert.deepEqual(r.measured.rounds, [{ r: 4, count: 4 }]);
  const radii = [...r.files.step.replace(/\s+/g, "").matchAll(/CYLINDRICAL_SURFACE\('',#\d+,([\d.]+)\)/g)].map((m) => Number(m[1])).sort((a, b) => a - b);
  assert.deepEqual(radii, [2.75, 2.75, 4, 4, 4, 4, 10]);
  assert.ok(!/FACETED|POLY_LOOP/.test(r.files.step)); assert.match(r.files.step, /SI_UNIT\(\.MILLI\.,\.METRE\.\)/);
  const cad = await loadEngine(), back = await cad.importSTEP(new Blob([r.files.step]));
  close(cad.measureVolume(back), 11835.337);
  assert.equal((await makePart(PLATE, { files: true })).files.step, r.files.step, "the same recipe gives the same file");
});

test("every recipe of before is made exactly, with the size it had", async () => {
  const index = json("../mech/samples/index.json"), guide = fs.readFileSync(new URL("../mech/GUIDE.md", import.meta.url), "utf8");
  const recipes = [...index.map((s) => json(`../mech/samples/${s.file}`)), JSON.parse(/```json\n([\s\S]*?)```/.exec(guide)[1]),
    ...["a wall hook", "a 40 mm knob with an 8 mm bore", "a hinge", "an M6 washer", "a 20 tooth gear"].map((w) => partFromWords(w).recipe).filter(Boolean)];
  assert.ok(recipes.length >= 11);
  for (const recipe of recipes) {
    const now = await makePart(recipe), old = await makePart(recipe, { maker: "flat" });
    assert.ok(now.ok && old.ok, recipe.name); assert.equal(old.maker, "flat");
    assert.equal(now.maker, "exact", `${recipe.name}: ${now.warnings.join(" | ")}`);
    now.size.forEach((v, i) => close(v, old.size[i], 0.06)); assert.ok(Math.abs(now.volumeCm3 / old.volumeCm3 - 1) < 0.01, `${recipe.name} ${now.volumeCm3} ${old.volumeCm3}`);
  }
});

test("all old shapes by their own sums", async () => {
  const v = async (p) => (await made({ name: "a", ...p })).measured.volumeMm3;
  close(await v({ shape: "cylinder", d: 10, h: 4, chamfer: 1 }), PI * 25 * 2 + 2 * PI / 3 * (25 + 20 + 16));
  close(await v({ shape: "cone", d: 10, d2: 4, h: 6 }), PI * 2 * (25 + 10 + 4)); close(await v({ shape: "cone", d: 10, d2: 0, h: 6 }), PI * 50);
  close(await v({ shape: "sphere", d: 12 }), 288 * PI); close(await v({ shape: "tube", d: 20, inner: 10, h: 10 }), 750 * PI);
  close(await v({ shape: "prism", sides: 6, d: 10, h: 2 }), 75 * Math.sqrt(3)); close(await v({ shape: "slot", length: 20, width: 6, h: 2 }), (84 + 9 * PI) * 2);
  close(await v({ shape: "extrude", points: [[0, 0], [20, 0], [20, 10], [0, 10]], h: 3, round: 2 }), (200 - (4 - PI) * 4) * 3);
  close(await v({ shape: "revolve", profile: [[5, 0], [8, 0], [8, 4], [5, 4]] }), PI * 39 * 4);
  const sunk = await made(box([20, 20, 10]), { name: "h", shape: "hole", d: 4, at: [0, 0, 10], countersink: 8 });
  close(sunk.measured.volumeMm3, 4000 - (PI * 4 * 8 + PI * 2 / 3 * (4 + 8 + 16)));
});

test("fillet and chamfer on named edges, and only there", async () => {
  const b = box([20, 30, 10]), v = async (...p) => (await made(b, ...p)).measured.volumeMm3;
  close(await v({ name: "f", shape: "fillet", edges: "block:upright", r: 3 }), 6000 - (4 - PI) * 9 * 10);
  close(await v({ name: "c", shape: "chamfer", edges: "block:upright", c: 2 }), 6000 - 4 * 2 * 10);
  const top = await made(b, { name: "c", shape: "chamfer", edges: ["block:top"], c: 1 });
  close(top.measured.volumeMm3, 20 * 30 * 9 + (600 + 18 * 28 + 4 * 19 * 29) / 6); assert.deepEqual(top.size, [20, 30, 10]);
  const rim = await made(box([20, 20, 10]), { name: "pin", shape: "hole", d: 6, at: [0, 0, 10] }, { name: "c", shape: "chamfer", edges: "pin:top", c: 1 });
  close(rim.measured.volumeMm3, 4000 - PI * 9 * 9 - PI / 3 * (9 + 12 + 16));
  const foot = await made(box([40, 40, 5]), { name: "post", shape: "cylinder", d: 10, h: 20 }, { name: "f", shape: "fillet", edges: "block+post", r: 2 });
  const area = (1 - PI / 4) * 4, off = 2 * (10 - 3 * PI) / (3 * (4 - PI)) ; // the middle of the corner piece, from the corner
  close(foot.measured.volumeMm3, 8000 + PI * 25 * 15 + 2 * PI * (5 + off) * area, 0.01);
  assert.match(await problem(b, { name: "f", shape: "fillet", edges: "lid:top", r: 1 }), /no step "lid".*block/);
  assert.match(await problem(b, { name: "f", shape: "fillet", edges: "block:under", r: 1 }), /top, bottom/);
  assert.match(await problem(b, { name: "f", shape: "fillet", edges: "block:upright", r: 15 }), /does not fit/);
});

test("shell, loft and sweep", async () => {
  close((await made(box([30, 20, 10]), { name: "hollow", shape: "shell", wall: 2 })).measured.volumeMm3, 6000 - 26 * 16 * 8);
  close((await made(box([30, 20, 10]), { name: "hollow", shape: "shell", wall: 2, open: ["block:front", "block:top"] })).measured.volumeMm3, 6000 - 26 * 18 * 8);
  close((await made({ name: "l", shape: "loft", sections: [{ z: 0, d: 20 }, { z: 20, d: 10 }] })).measured.volumeMm3, PI * 20 / 3 * 175);
  close((await made({ name: "l", shape: "loft", sections: [{ z: 0, size: [20, 10] }, { z: 12, size: [20, 10] }, { z: 24, size: [10, 5] }] })).measured.volumeMm3, 2400 + 4 * (200 + 50 + 100));
  const pipe = await made({ name: "p", shape: "sweep", d: 6, inner: 4, along: [[0, 0, 0], [0, 0, 30], [40, 0, 30]], bend: 10 });
  close(pipe.measured.volumeMm3, PI * 5 * (20 + 30 + 5 * PI), 0.01); assert.deepEqual(pipe.size, [43, 6, 33]);
  close((await made({ name: "p", shape: "sweep", width: 4, h: 2, along: [[0, 0, 0], [20, 0, 0], [20, 20, 0]] })).measured.volumeMm3, 4 * 2 * 40);
  assert.match(await problem({ name: "p", shape: "sweep", d: 6, along: [[0, 0, 0], [0, 0, 5], [9, 0, 5]], bend: 10 }), /bend/);
});

test("threads: outside, inside, and the sum of each", async () => {
  const H = 0.61343, flank = Math.tan(PI / 6), sum = (d, P, h) => { const r = d / 2 - H * P, t = P / 16, w = t + H * P * flank, a = H * P * (w + t), c = r + H * P * (2 * w + 4 * t) / (3 * (2 * w + 2 * t)); return PI * r * r * h + a * 2 * PI * c * h / P; };
  const bolt = await made({ name: "m8", shape: "thread", d: 8, h: 10 });
  close(bolt.measured.volumeMm3, sum(8, 1.25, 10), 0.05); close(bolt.size[0], 8, 0.05); assert.equal(bolt.size[2], 10);
  const long = await made({ name: "m3", shape: "thread", d: 3, h: 30 }); // 60 turns, sewn from slices
  close(long.measured.volumeMm3 / sum(3, 0.5, 30), 1, 0.0002); assert.equal(long.size[2], 30);
  // Odd lengths too: the volume of every one is compared inside, and a wrong one is refused.
  const cad = await loadEngine(), { threadOf } = await import("../mech/exact-thread.mjs");
  for (const cut of [false, true]) for (const turns of [0.35, 1.6, 1.7, 2.5, 3.7, 4.6, 5, 6.7, 41.7, 5]) assert.doesNotThrow(() => threadOf(cad, { d: 6, pitch: 1, h: turns, play: 0.2, cut }), `${turns} turns`);
  const nut = await made(box([13, 13, 5]), { name: "m8", shape: "thread", d: 8, h: 5, cut: true });
  assert.ok(nut.measured.volumeMm3 > 845 - PI * 16 * 5 && nut.measured.volumeMm3 < 845 - PI * 3.3235 ** 2 * 5, String(nut.measured.volumeMm3));
  assert.match(await problem({ name: "x", shape: "thread", d: 7.3, h: 5 }), /pitch/);
  assert.match(await problem({ name: "x", shape: "thread", d: 3, h: 300 }), /turns/);
});

test("a gear's flanks are true involutes, its tip and root true circles", async () => {
  const cad = await loadEngine(), { gearDrawing } = await import("../mech/exact-gear.mjs");
  for (const [teeth, module] of [[8, 2], [20, 2], [60, 1.5]]) {
    const pitch = teeth * module / 2, base = pitch * Math.cos(PI / 9), tip = pitch + module, root = pitch - 1.25 * module, inv = (r) => { const t = Math.sqrt((r / base) ** 2 - 1); return t - Math.atan(t); }, wide = PI / (2 * teeth) * 0.96 + inv(pitch);
    const edges = gearDrawing(cad, teeth, module).sketchOnPlane("XY").wire.edges;
    // The area by its own sum: tooth and gap as rings of a thousandth, each as wide as the involute says.
    let area = PI * root ** 2;
    for (let i = 0, n = 20000, dr = (tip - root) / n; i < n; i += 1) { const r = root + dr * (i + 0.5); area += 2 * teeth * (wide - inv(Math.max(r, base))) * r * dr; }
    close(cad.measureVolume(gearDrawing(cad, teeth, module).sketchOnPlane("XY").extrude(5)) / (area * 5), 1, 0.0002);
    assert.equal(edges.filter((e) => e.geomType === "CIRCLE").length, 2 * teeth);
    for (const e of edges.filter((one) => one.geomType !== "LINE")) for (let i = 1; i < 10; i += 1) {
      const [x, y] = e.pointAt(i / 10).toTuple(), r = Math.hypot(x, y);
      if (e.geomType === "CIRCLE") { assert.ok(Math.min(Math.abs(r - tip), Math.abs(r - root)) < 1e-6, String(r)); continue; }
      const step = 2 * PI / teeth, a = Math.atan2(y, x), off = Math.abs(a - Math.round(a / step) * step) * r, want = (wide - inv(r)) * r;
      assert.ok(Math.abs(off - want) < 0.001, `${teeth} teeth: ${(off - want).toFixed(5)} mm beside the involute at radius ${r.toFixed(2)}`);
    }
  }
  assert.deepEqual((await made({ name: "g", shape: "gear", teeth: 20, module: 2, h: 5, bore: 8 })).size, [44, 44, 5]);
});

test("no new word is one the AI tools refuse for safety", () => {
  for (const word of Object.entries(MORE).flatMap(([shape, [needed, more]]) => [shape, ...needed, ...more])) assert.ok(!FORBIDDEN_PATH_KEYS.has(word.toLowerCase()), word);
});

test("text stands out or is cut in, and keeps the place it is given", async () => {
  const v = async (extra) => (await made(box([60, 20, 4]), { name: "label", shape: "text", text: "M8 x1", tall: 8, h: 1, ...extra })).measured.volumeMm3;
  const up = await v({ at: [0, 0, 4] }), down = await v({ at: [0, 0, 3], cut: true });
  assert.ok(up > 4830 && up < 4960, String(up)); close(up - 4800, 4800 - down);
  const word = await made({ name: "label", shape: "text", text: "HELLO", tall: 10, h: 2 }); close(word.size[1], 10, 0.01); assert.equal(word.size[2], 2);
  assert.match(await problem({ name: "label", shape: "text", text: "a\u{1F600}", tall: 8, h: 1 }), /letter/);
});

test("without the engine the old maker does the old shapes and says so; the new ones are refused in a sentence", async () => {
  const engine = async () => { throw new Error("no room"); };
  const old = await makePart(PLATE, { files: true, engine });
  assert.ok(old.ok && old.maker === "flat"); assert.match(old.warnings.join(" "), /old maker.*no room/); assert.match(old.files.step, /FACETED_BREP/);
  const no = await makePart(part(box([10, 10, 10]), { name: "f", shape: "fillet", edges: "block:top", r: 1 }), { engine });
  assert.equal(no.ok, false); assert.match(no.problems[0], /exact maker.*no room/);
});

test("wrong new shapes get a sentence, never a crash", async () => {
  for (const p of [{ shape: "fillet", r: 1 }, { shape: "fillet", edges: 5, r: 1 }, { shape: "fillet", edges: "block:top", r: 1, at: [0, 0, 0] }, { shape: "shell" }, { shape: "shell", wall: 2, open: "x" }, { shape: "shell", wall: 20 }, { shape: "loft", sections: [{ z: 0, d: 5 }] },
    { shape: "loft", sections: [{ z: 0, d: 5 }, { z: 0, d: 4 }] }, { shape: "loft", sections: [{ z: 0 }, { z: 3, d: 4 }] }, { shape: "sweep", d: 2, along: [[0, 0, 0]] }, { shape: "sweep", along: [[0, 0, 0], [0, 0, 9]] }, { shape: "text", text: "", tall: 5, h: 1 }, { shape: "text", text: 7, tall: 5, h: 1 }, { shape: "thread", d: 8 }]) {
    const said = await problem(box([10, 10, 10]), { name: "x", ...p }); assert.ok(said.length > 12 && !/undefined|object Object|\[native|NaN/.test(said), `${JSON.stringify(p)}: ${said}`);
  }
  assert.ok(await problem({ name: "f", shape: "fillet", edges: "all", r: 1 }), "a fillet of nothing");
});

test("the engine's files are the ones of replicad 1.2.2 and replicad-opencascadejs 1.2.1, unchanged, with their licences", () => {
  const sums = { "opencascade/LICENSE": "20c17d8b8c48a600800dfd14f95d5cb9ff47066a9641ddeab48dc54aec96e331", "opencascade/replicad_single.js": "465b68c209b416396857fad30a6e33e7f5407907373cfe240c194af6d80c4a1d", "opencascade/replicad_single.wasm": "a9335919fa64bfeaee3e241d3139ad134022682429c6688e20d8ca12093d33d9",
    "replicad/LICENSE": "7a3c098c1cf5d8de05efa0b930e7c8398c221da2a59032b617057fb7f122cf70", "replicad/casting-vXEZqO1R.js": "8f4e3e6f92e273551fa12b42e30ade1fb62340eed777b2c27e99521779c3d46b", "replicad/replicad.js": "0f615937a3988c15e6359108974e2f916a3f12baca8a1bc77c031e711da7cc29" };
  for (const [file, sum] of Object.entries(sums)) assert.equal(createHash("sha256").update(fs.readFileSync(new URL(`../mech/engine/${file}`, import.meta.url))).digest("hex"), sum, file);
});
