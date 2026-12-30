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
import { partGeometry, mergeGeometry } from "../site/part-geometry.mjs";
import { rigOf } from "../site/rig.js";
import { colourHex } from "../site/recipe-voxels.js";
import { ALL_MOVES, movePose } from "../site/moves-more.js";
import { remiClips } from "./remi_moves.mjs";
import { heldUp } from "./held_up.mjs";
import * as THREE from "../site/vendor/three/three.bundle.min.js";
import { glbOf, hexOf, CELL } from "./model_glb.mjs";
import { pictureOf } from "./model_picture.mjs";

export const STYLES = ["blocks", "voxels"];
export const GAMES = ["godot", "remi-adventure"];
export const HEROES = CAST.map(([label, words]) => [words, label]).filter(([words]) => words !== "small hero");
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// One coloured mesh for each part name, in block cells; `hex` is the real colour of each triangle.
function meshesOf(parts) {
  const names = new Map();
  for (const p of parts) if (!p.drawn || p.faces) names.set(p.name, [...(names.get(p.name) || []), p]);
  return [...names].map(([name, shapes]) => {
    const cubes = shapes[0].faces;
    const g = cubes ? partGeometry(THREE, shapes[0]) : mergeGeometry(THREE, shapes, {});
    const array = (key) => g.getAttribute(key).array;
    const hex = cubes
      ? Array.from({ length: array("base").length / 9 }, (_, t) => hexOf(array("base").subarray(t * 9, t * 9 + 3)))
      : shapes.flatMap((s) => Array(partGeometry(THREE, s).getAttribute("position").count / 3).fill(colourHex(s.colour, {}).toLowerCase()));
    return { name, position: array("position"), color: array("color"), hex, normal: array("normal"), cubes: Boolean(cubes) };
  });
}

/** The hero drawn in a look: its parts as meshes, and its joints. */
export async function drawnOf(recipe, style) {
  const M = await loadManifold(), drawn = dress(recipe, style), parts = buildLook(M, drawn, buildParts), meshes = meshesOf(parts);
  parts.forEach((p) => p.solid.delete());
  return { drawn, meshes, rig: { ...rigOf(drawn), scale: drawn.unit / 2, unit: drawn.unit } };
}

/** `hero` is words or a hero recipe; `game` is one of GAMES; `height` in metres, else 2.5 cm to a cell. */
export async function modelOf(hero, style, { game = "godot", height } = {}) {
  const recipe = typeof hero === "string" ? heroOf(hero) : hero, { drawn, meshes, rig } = await drawnOf(recipe, style);
  const remi = game === "remi-adventure";
  const clips = remi ? remiClips(rig, drawn) : ALL_MOVES.map((m) => ({ ...m, loop: ["idle", "walk", "run"].includes(m.id), pose: (t) => movePose(rig, m.id, t) }));
  const span = (i) => meshes.reduce(([low, high], m) => m.position.reduce(([a, b], v, k) => (k % 3 === i ? [Math.min(a, v), Math.max(b, v)] : [a, b]), [low, high]), [Infinity, -Infinity]);
  const cells = [0, 1, 2].map((i) => span(i)[1] - span(i)[0]);
  const cell = height ? height / cells[1] : CELL;
  const name = typeof hero === "string" ? hero : recipe.name;
  const held = clips.map((c) => heldUp(rig, meshes, c));
  const { glb, triangles } = glbOf(`${name} ${style}`, meshes, rig, { clips: held, paints: recipe.palette, quarter: remi, cell });
  const size = cells.map((n) => Math.round(n * cell * 100) / 100);
  return { hero, style, recipe, glb, triangles, size, moves: clips.map((c) => c.id), picture: await pictureOf(meshes) };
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
  if ((hero && !HEROES.some(([h]) => h === hero)) || (style && !STYLES.includes(style))) throw new Error(`Heroes: ${HEROES.map(([h]) => h).join(", ")}. Styles: ${STYLES.join(", ")}.`);
  for (const s of style ? [style] : STYLES) {
    fs.mkdirSync(path.join(out, s), { recursive: true });
    for (const [h] of hero ? [[hero]] : HEROES) {
      const { glb } = await modelOf(h, s, { game });
      fs.writeFileSync(path.join(out, s, `${h}.glb`), glb);
      console.log(`${path.join(out, s, `${h}.glb`)}: ${Math.round(glb.length / 1024)} KB`);
    }
  }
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
  const licence = "MIT: free to use in your games; keep LICENSE.txt with them.";
  fs.writeFileSync(path.join(out, "list.json"), `${JSON.stringify({ licence, models }, null, 1)}\n`);
  fs.copyFileSync(path.join(root, "LICENSE"), path.join(out, "LICENSE.txt"));
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) await main();
