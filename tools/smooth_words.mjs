// From one sentence to a recipe, a picture from four sides and a picture of the face.
//   node tools/smooth_words.mjs "a small red dragon with gold wings" --out FOLDER [--seed 2] [--no-pictures]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { wishFromWords } from "../site/smooth/words.js";
import { makeRecipe, refused } from "../site/smooth/wish.js";
import { KIND_WORDS } from "../site/smooth/words-list.js";

const args = process.argv.slice(2);
const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const out = value("--out"), sentence = args[0];
if (!sentence || sentence.startsWith("--") || !out) {
  console.log('Use: node tools/smooth_words.mjs "a small red dragon" --out FOLDER [--seed 2] [--no-pictures]');
  process.exit(1);
}
const { wish, used, unknown, dropped } = wishFromWords(sentence);
if (value("--seed") !== undefined) wish.seed = Number(value("--seed")) | 0;
console.log(`used: ${used.join(", ") || "nothing"}`);
console.log(`unknown: ${unknown.join(", ") || "nothing"}`);
// Said openly: with no kind in the sentence, a dragon stands in.
const named = used.map((u) => u.replace(/^.*\((.*)\)$/, "$1")).some((u) => KIND_WORDS.has(u) || KIND_WORDS.has(u.replace(/s$/, "")));
console.log(`kind: ${wish.kind}${named ? "" : " (no kind was named, so a dragon)"}`);

fs.mkdirSync(out, { recursive: true });
const not = refused(wish);
if (not.length) console.log(`not on this one: ${not.join(", ")}`);
if (dropped.length) console.log(`not made: ${dropped.join(", ")}`);
const recipe = path.join(out, "recipe.json");
fs.writeFileSync(recipe, `${JSON.stringify(makeRecipe(wish), null, 1)}\n`);
console.log(recipe);
if (!args.includes("--no-pictures")) {
  const draw = fileURLToPath(new URL("smooth_picture.mjs", import.meta.url));
  for (const [file, more] of [["row.png", []], ["face.png", ["--face"]]]) {
    execFileSync(process.execPath, [draw, recipe, path.join(out, file), ...more], { stdio: "inherit" });
  }
}
