import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { buildPart } from "../mech/build.mjs";
import { makePart } from "../mech/report.mjs";

const samplesUrl = new URL("../mech/samples/", import.meta.url);
const index = JSON.parse(await readFile(new URL("index.json", samplesUrl), "utf8"));
const files = (await readdir(samplesUrl)).filter((name) => name.endsWith(".json") && name !== "index.json").sort();

test("the sample index lists exactly the eight sample files", () => {
  assert.equal(index.length, 8);
  assert.deepEqual(index.map((sample) => sample.file).sort(), files);
  assert.equal(new Set(index.map((sample) => sample.file)).size, files.length);
  for (const sample of index) {
    assert.match(sample.file, /^[a-z0-9_]+\.json$/);
    assert.ok(typeof sample.title === "string" && sample.title.length > 0, `${sample.file}: title`);
    assert.ok(typeof sample.words === "string" && sample.words.length > 0, `${sample.file}: words`);
  }
});

for (const entry of index) {
  const url = new URL(entry.file, samplesUrl);
  const recipe = JSON.parse(await readFile(url, "utf8"));

  test(`${entry.file}: one solid with no problems and all download formats`, async (t) => {
    const built = await buildPart(recipe);
    t.after(() => built.solid.delete());
    assert.equal(built.part.name, entry.file.slice(0, -5));
    assert.equal(built.solid.status(), "NoError");
    assert.equal(built.solid.decompose().length, 1);
    assert.ok(built.solid.volume() > 0);

    const made = await makePart(recipe, { files: true });
    assert.ok(made.ok, made.problems.join("\n"));
    assert.equal(made.problems.length, 0);
    assert.ok(made.volumeCm3 > 0);
    for (const format of ["stl", "glb", "step"]) {
      const file = made.files[format];
      const bytes = typeof file === "string" ? Buffer.byteLength(file) : file.byteLength;
      assert.ok(bytes > 0, `${format} has bytes`);
      if (format === "step") assert.ok(file.startsWith("ISO-10303-21;"));
      if (format === "glb") assert.equal(new DataView(file.buffer, file.byteOffset).getUint32(0, true), 0x46546c67);
    }
  });
}
