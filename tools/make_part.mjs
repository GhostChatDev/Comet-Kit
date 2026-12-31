// A machine part from a sentence: STEP for CAD, STL for a printer, GLB for a game, the recipe and a picture.
//   node tools/make_part.mjs "an L bracket 60 x 40 x 5 mm with 4 M4 holes" out/bracket
import fs from "node:fs";
import path from "node:path";
import { partFromWords } from "../mech/words.mjs";
import { runMakePart } from "../mcp/tools_part.mjs";

const [text, out] = process.argv.slice(2);
if (!text || !out) { console.error('Use: node tools/make_part.mjs "a plate 80 x 50 x 4 mm with 4 M4 holes" out/plate'); process.exit(1); }
const read = partFromWords(text);
if (read.problem) { console.error(read.problem); process.exit(1); }
const folder = path.dirname(path.resolve(out));
fs.mkdirSync(folder, { recursive: true });
const write = (name, bytes) => { const at = path.join(folder, name); fs.writeFileSync(at, bytes); return { path: at }; };
const made = await runMakePart(read.recipe, path.basename(out), write);
if (made.problem) { console.error(made.problem); process.exit(1); }
write(`${path.basename(out)}.json`, `${JSON.stringify(read.recipe, null, 1)}\n`);
const { sizeMm, grams, material, warnings } = JSON.parse(made.text);
console.log(`${out}: ${sizeMm.join(" x ")} mm, ${grams} g in ${material}. Files: .step .stl .glb .json -preview.png`);
console.log(`Understood: ${read.understood.join(", ")}.${read.guessed.length ? ` Guessed: ${read.guessed.join(", ")}.` : ""}${read.unknown.length ? ` Not understood: ${read.unknown.join(", ")}.` : ""}`);
for (const line of [...read.notes, ...warnings]) console.log(`Note: ${line}`);
