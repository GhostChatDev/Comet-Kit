// Saves every ready hero as a game model: models/<style>/<hero>.glb, .json and .png, and
// models/list.json. The same files come out each time.   node tools/make_models.mjs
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
import * as THREE from "../site/vendor/three/three.bundle.min.js";
import { glbOf, CELL } from "./model_glb.mjs";
import { pictureOf } from "./model_picture.mjs";

export const STYLES = ["blocks", "voxels"];
export const HEROES = CAST.map(([label, words]) => [words, label]).filter(([words]) => words !== "small hero");
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// One coloured mesh for each part name, in block cells.
function meshesOf(parts) {
  const names = new Map();
  for (const p of parts) if (!p.drawn || p.faces) names.set(p.name, [...(names.get(p.name) || []), p]);
  return [...names].map(([name, shapes]) => {
    const g = shapes[0].faces ? partGeometry(THREE, shapes[0]) : mergeGeometry(THREE, shapes, {});
    const array = (key) => g.getAttribute(key).array;
    return { name, position: array("position"), color: array("color"), ...(shapes[0].faces ? {} : { normal: array("normal") }) };
  });
}

export async function modelOf(hero, style) {
  const M = await loadManifold(), recipe = heroOf(hero), drawn = dress(recipe, style);
  const parts = buildLook(M, drawn, buildParts), meshes = meshesOf(parts), rig = rigOf(drawn);
  parts.forEach((p) => p.solid.delete());
  const { glb, triangles } = glbOf(`${hero} ${style}`, meshes, rig);
  const span = (i) => meshes.reduce(([low, high], m) => m.position.reduce(([a, b], v, k) => (k % 3 === i ? [Math.min(a, v), Math.max(b, v)] : [a, b]), [low, high]), [Infinity, -Infinity]);
  const size = [0, 1, 2].map((i) => Math.round((span(i)[1] - span(i)[0]) * CELL * 100) / 100);
  return { hero, style, recipe, glb, triangles, size, picture: await pictureOf(meshes) };
}

/** A model's line in list.json. */
export function list({ hero, style, glb, triangles, size }) {
  const name = HEROES.find(([words]) => words === hero)[1];
  return { name, hero, style, file: `${style}/${hero}.glb`, recipe: `${style}/${hero}.json`, picture: `${style}/${hero}.png`, size, height: size[1], triangles, bytes: glb.length };
}

async function main() {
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
