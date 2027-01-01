// Backgrounds on the create page: the finished layers are measured; what needs Python is never pretended.   node --test tests/create_background.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { create } from "../site/create/agent.js";
import { sayLine } from "../site/create/facts.js";
import { guess, toolOfRecipe } from "../site/create/guess.js";
import { measureLayers, seamIn } from "../site/create/layers.js";
import { guideOf, makeAndMeasure } from "../site/create/makers.js";
import { unzipped } from "../site/create/unzip.js";

const line = (fact, want) => ({ says: fact, fact, want }), python = spawnSync("python3", ["-c", "import numpy, PIL"]).status === 0;
const wrong = (made) => { assert.equal(made.problem, undefined); return made.lines.filter((l) => l.ok !== true).map(sayLine); };

test("a ready scene: every layer is there, the edges join, the files are whole", async () => {
  const made = await makeAndMeasure("background", { kind: "background", scene: "forest" }, [line("scene", "forest"), line("mood", "day"), line("particles", "leaves"), line("layers", 7), line("width", 1920)]);
  assert.deepEqual(wrong(made), []); const pack = await unzipped(made.files.PNG[1]); assert.equal(pack.length, 8);
  const game = await unzipped(await made.files.Godot[1]()), scene = new TextDecoder().decode(game.find((f) => f.name.endsWith("main.tscn")).bytes);
  assert.equal(scene.match(/type="Parallax2D"/g).length, 7); assert.match(scene, /autoscroll = Vector2\(60, 70\)/); assert.match(scene, /repeat_size = Vector2\(1920, 1080\)/);
});

test("a seam, a lost layer, an empty one and a hole in the sky are found", async () => {
  const made = await makeAndMeasure("background", { kind: "background", scene: "meadow" }), good = made.show.layers, far = good.find((l) => l.name === "far").picture;
  const narrow = (p, w) => { const data = new Uint8ClampedArray(w * p.height * 4); for (let y = 0; y < p.height; y += 1) data.set(p.data.subarray(y * p.width * 4, (y * p.width + w) * 4), y * w * 4); return { data, width: w, height: p.height }; };
  assert.equal(seamIn(far), false); assert.equal(seamIn(narrow(far, 1500)), true);
  const swap = (name, picture) => measureLayers(good.map((l) => (l.name === name ? { ...l, picture } : l)));
  assert.equal(swap("far", narrow(far, 1500))["layers with a seam"], 1); assert.equal(measureLayers(good.filter((l) => l.name !== "near"))["missing layers"], 1);
  const blank = { ...far, data: new Uint8ClampedArray(far.data.length) }; assert.equal(swap("middle", blank)["empty layers"], 1); assert.equal(swap("sky", far)["sky without holes"], false);
});

test("other moods and looks come from the real maker in Python", { skip: !python }, async () => {
  const made = await makeAndMeasure("background", { kind: "background", scene: "town", mood: "night", look: "pixel", seed: 4 }, [line("mood", "night"), line("look", "pixel"), line("particles", "fireflies")]), day = await makeAndMeasure("background", { kind: "background", scene: "town" });
  assert.deepEqual(wrong(made), []); assert.ok(made.facts.brightness < day.facts.brightness * 0.7, `${made.facts.brightness} ${day.facts.brightness}`);
});

test("without Python nothing is made: the page says so and gives the one sentence", async () => {
  const before = process.env.COMET_PYTHON; process.env.COMET_PYTHON = "/there/is/no/python";
  try {
    const recipe = { kind: "background", scene: "snow", mood: "night", look: "paper", seed: 3 }, made = await makeAndMeasure("background", recipe);
    assert.match(made.problem, /needs Python/); assert.match(made.sentence, /backdrop\/make\.py snow --mood night --look paper --seed 3/); assert.equal(made.files, undefined);
    let asked = 0; const got = await create("a snowy night, like cut paper", { only: "background", ask: async () => { asked += 1; return { text: JSON.stringify({ plan: [line("mood", "night")], recipe }), cost: 0.01 }; } });
    assert.match(got.stop, /nothing was made/); assert.equal(got.sentence, made.sentence); assert.equal(asked, 1, "it is not tried three times"); assert.equal(got.done, undefined);
  } finally { if (before === undefined) delete process.env.COMET_PYTHON; else process.env.COMET_PYTHON = before; }
});

test("a wrong recipe gives one sentence, the guide names all there is, plain words find it", async () => {
  for (const [bad, says] of [[{ scene: "volcano" }, /meadow/], [{ scene: "town", mood: "rainy" }, /sunset/], [{ scene: "town", look: "oil" }, /crayon/], [{ scene: "town", seed: -1 }, /99999/]]) assert.match((await makeAndMeasure("background", { kind: "background", ...bad })).problem, says);
  const { text, factWords } = await guideOf("background"); for (const w of ["underwater", "sunset", "crayon", "lighthouse", "rain"]) assert.ok(text.includes(w), w); assert.match(factWords, /particles/);
  assert.equal(guess("a background of a snowy forest in layers"), "background"); assert.equal(toolOfRecipe({ kind: "background" }), "background");
});
