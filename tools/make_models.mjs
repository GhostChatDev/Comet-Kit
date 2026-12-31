// Saves every ready hero as a game model: models/<style>/<hero>.glb, .json and .png, and
// models/list.json. The same files come out each time.   node tools/make_models.mjs
// For Remi's 3D adventure (its moves, looking to +x):
//   node tools/make_models.mjs --for remi-adventure --out FOLDER [hero] [style]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadManifold } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";
import { CAST, heroOf } from "../site/cast.js";
import { dress } from "../site/looks.js";
import { buildLook } from "../site/look-build.js";
import { rigFor } from "../site/hero-sheet.js";
import { meshesOf, gameClips, cellsAcross } from "../site/hero-model.mjs";
import { remiClips } from "./remi_moves.mjs";
import { MORE_MOVES, speedOf } from "../site/moves-borrowed.js";
import { heldUp } from "../site/held-up.mjs";
import { glbOf, CELL } from "./model_glb.mjs";
import { pictureOf } from "./model_picture.mjs";

export const STYLES = ["blocks", "voxels"];
export const GAMES = ["godot", "remi-adventure"];
export const HEROES = CAST.map(([label, words]) => [words, label]).filter(([words]) => words !== "small hero");
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

/** The hero drawn in a look: its parts as meshes, and its joints. */
export async function drawnOf(recipe, style) {
  const M = await loadManifold(), drawn = dress(recipe, style), parts = buildLook(M, drawn, buildParts), meshes = meshesOf(parts, drawn.palette);
  parts.forEach((p) => p.solid.delete());
  return { drawn, meshes, rig: rigFor(drawn) };
}

// A mesh in the colours the game file gets: one for each triangle, without the small step between cubes.
const linear = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const asPainted = ({ position, hex }) => ({ position, color: Float32Array.from(hex.flatMap((h) => Array(3).fill(linear(h)).flat())) });

/** `hero` is words or a hero recipe; `game` is one of GAMES; `height` in metres, else 2.5 cm to a cell; `more` puts the borrowed moves in too. */
export async function modelOf(hero, style, { game = "godot", height, more = false } = {}) {
  const recipe = typeof hero === "string" ? heroOf(hero) : hero, { drawn, meshes, rig } = await drawnOf(recipe, style);
  const remi = game === "remi-adventure";
  const clips = remi ? remiClips(rig, drawn) : gameClips(rig, more ? MORE_MOVES : []);
  const cells = cellsAcross(meshes);
  const cell = height ? height / cells[1] : CELL;
  const name = typeof hero === "string" ? hero : recipe.name;
  const held = clips.map((c) => heldUp(rig, meshes, c));
  const { glb, triangles } = glbOf(`${name} ${style}`, meshes, rig, { clips: held, paints: recipe.palette, quarter: remi, cell });
  const size = cells.map((n) => Math.round(n * cell * 100) / 100);
  return { hero, style, recipe, glb, triangles, size, moves: clips.map((c) => c.id), speeds: Object.fromEntries(clips.map((c) => [c.id, Math.round(speedOf(rig, c.id) * cell * 100) / 100]).filter(([, metres]) => metres)), picture: await pictureOf(meshes.map(asPainted)) };
}

/** A model's line in list.json. */
export function list({ hero, style, glb, triangles, size }) {
  const name = HEROES.find(([words]) => words === hero)[1];
  return { name, hero, style, file: `${style}/${hero}.glb`, recipe: `${style}/${hero}.json`, picture: `${style}/${hero}.png`, size, height: size[1], triangles, bytes: glb.length };
}

// The game files with other moves or another facing; nothing in models/ is touched.
async function forGame(words) {
  const value = (flag) => { const i = words.indexOf(flag); return i < 0 ? "" : words.splice(i, 2)[1] || ""; };
  const game = value("--for"), out = value("--out"), [hero, style] = words;
  if (!GAMES.includes(game) || !out) throw new Error(`Say --for ${GAMES.join(" or ")} and --out FOLDER.`);
  const ready = path.join(root, "models"), inside = path.relative(ready, path.resolve(out));
  if (!inside.startsWith("..") && !path.isAbsolute(inside)) throw new Error("--out cannot be models/: those are the ready models. Give another folder.");
  if ((hero && !HEROES.some(([h]) => h === hero)) || (style && !STYLES.includes(style))) throw new Error(`Heroes: ${HEROES.map(([h]) => h).join(", ")}. Styles: ${STYLES.join(", ")}.`);
  for (const s of style ? [style] : STYLES) {
    fs.mkdirSync(path.join(out, s), { recursive: true });
    for (const [h] of hero ? [[hero]] : HEROES) {
      const { glb } = await modelOf(h, s, { game });
      fs.writeFileSync(path.join(out, s, `${h}.glb`), glb);
      console.log(`${path.join(out, s, `${h}.glb`)}: ${Math.round(glb.length / 1024)} KB`);
    }
  }
  fs.copyFileSync(path.join(root, "LICENSE"), path.join(out, "LICENSE.txt"));
}

/** What these words ask for. An unknown word stops here: making the ready models clears models/ first. */
export function whatToMake(words) {
  if (words.includes("--for")) return "game files";
  if (words.length) throw new Error(`Run it with no words to make models/ again, or with --for ${GAMES.join(" or ")} and --out FOLDER [hero] [style].`);
  return "ready models";
}

async function main() {
  const words = process.argv.slice(2);
  if (whatToMake(words) === "game files") return forGame(words);
  const out = path.join(root, "models"), models = [];
  fs.rmSync(out, { recursive: true, force: true });
  for (const style of STYLES) {
    fs.mkdirSync(path.join(out, style), { recursive: true });
    for (const [hero] of HEROES) {
      const made = await modelOf(hero, style), line = list(made);
      fs.writeFileSync(path.join(out, line.file), made.glb);
      fs.writeFileSync(path.join(out, line.picture), made.picture);
      fs.writeFileSync(path.join(out, line.recipe), `${JSON.stringify(made.recipe)}\n`);
      models.push(line);
      console.log(`${line.file}: ${line.triangles} triangles, ${Math.round(line.bytes / 1024)} KB, ${line.height} m`);
    }
  }
  const licence = "Free to use in your games, also ones you sell; see LICENSE.txt.";
  fs.writeFileSync(path.join(out, "list.json"), `${JSON.stringify({ licence, models }, null, 1)}\n`);
  fs.copyFileSync(path.join(root, "LICENSE"), path.join(out, "LICENSE.txt"));
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) await main();
