// Make real GIFs for the independent Pillow checks. Node writes pixels, never reads the GIFs.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { gifBytes } from "../site/gif.js";
import { turnGif, GIF_FRAMES, GIF_SIZE, GRASS } from "../site/gif-thing.js";

const out = process.argv[2];
assert.ok(out, "an output folder is needed");
fs.mkdirSync(out, { recursive: true });
const write = (name, bytes) => fs.writeFileSync(path.join(out, name), bytes);

for (const count of [4, 16, 60, 120, 200, 256]) {
  const colours = Array.from({ length: count }, (_, i) => [(i * 73 + 19) % 256, (i * 149 + 43) % 256, (i * 211 + 71) % 256]);
  const frames = [];
  for (let f = 0; f < 3; f += 1) {
    const rgba = new Uint8Array(128 * 96 * 4);
    for (let p = 0; p < 128 * 96; p += 1) {
      const c = colours[(p * 17 + p * p * 3 + f * 29) % count];
      rgba.set([...c, 255], p * 4);
    }
    frames.push({ rgba, width: 128, height: 96 });
    write(`colours-${count}-frame-${f}.rgb`, rgba);
  }
  write(`colours-${count}.gif`, gifBytes(frames, { delayMs: 80, background: colours[0] }));
}

// A see-through picture with 256 solid colours still needs its own transparent slot.
{
  const colours = Array.from({ length: 256 }, (_, i) => [i, (i * 73) % 256, (i * 149) % 256]);
  const rgba = new Uint8Array(256 * 4);
  colours.forEach((colour, i) => rgba.set([...colour, i === 255 ? 0 : 255], i * 4));
  write("transparent-256.gif", gifBytes([{ rgba, width: 16, height: 16 }]));
  write("transparent-256.rgb", rgba);
}
// The exact background reserves a slot even when no source pixel uses it.
{
  const colours = Array.from({ length: 256 }, (_, i) => [(i * 17 + 11) % 256, (i * 53 + 23) % 256, (i * 97 + 41) % 256]);
  const rgba = new Uint8Array(256 * 4);
  colours.forEach((colour, i) => rgba.set([...colour, 255], i * 4));
  write("background-outside.gif", gifBytes([{ rgba, width: 16, height: 16 }], { background: [134, 171, 92] }));
  write("background-outside.rgb", rgba);
}

const index = JSON.parse(fs.readFileSync(new URL("../templates/index.json", import.meta.url), "utf8"));
const names = index.templates.map((t) => t.name);
for (const extra of ["lighthouse", "shed", "tractor"]) if (!names.includes(extra)) names.push(extra);
assert.equal(names.length, 14);
const report = [];
for (const name of names) {
  const recipe = JSON.parse(fs.readFileSync(new URL(`../templates/${name}/recipe.json`, import.meta.url), "utf8"));
  const one = turnGif(recipe);
  const two = turnGif(recipe);
  assert.deepEqual(one.bytes, two.bytes, `${name}: the same recipe must give the same bytes`);
  write(`${name}.gif`, one.bytes);
  report.push({ name, bytes: one.bytes.length, width: one.width, height: one.height, frames: one.frames, background: GRASS });
  console.log(`${name}: ${one.bytes.length} bytes`);
}
write("report.json", JSON.stringify(report, null, 2));
