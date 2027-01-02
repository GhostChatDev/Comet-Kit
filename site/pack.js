// A pack: several recipes of any kind -> one ZIP that opens as a Godot project.
// The other engines (parts, pixel art, sound) are handed in, because the published site and
// the repository keep them in different places: { findPartProblems, makePart, partPicture,
// makeSheet, render, validateSound, godot: { fileName: text } }.
import { findProblems } from "./recipe-rules.js";
import { exportRecipe } from "./recipe-export.js";
import { makeTurnSheet } from "./turn-sheet.js";
import { pngBytes } from "./png.js";
import { zipBytes } from "./zip.js";
import { notDevice } from "./plain-name.js";

export const MAX_ITEMS = 30;

/** The engines from the loaded modules: the page and the tools import them from their own places. */
export function enginesFrom({ sheet, report, build, view, render, sfx, model }, godot) {
  return {
    makeSheet: sheet.makeSheet,
    makePart: report.makePart,
    partPicture: async (recipe) => {
      const { solid, part } = await build.buildPart(recipe);
      try {
        const { data, width, height } = view.partPicture(solid, part.colour);
        return { rgba: data, width, height };
      } finally {
        solid.delete();
      }
    },
    render: render.render,
    validateSound: sfx.validateRecipe,
    thingModel: model.thingModel,
    godot,
  };
}
const text = (s) => new TextEncoder().encode(s);
const json = (v) => text(`${JSON.stringify(v, null, 1)}\n`);

/** "thing", "pixel", "part", "sound", "song" or "hero". */
export function kindOf(recipe) {
  const kind = recipe?.kind;
  if (kind === "pixel" || kind === "part" || kind === "hero") return kind;
  if (kind === "music") return "song";
  return typeof kind === "string" ? "sound" : "thing";
}

/** The first thing wrong with a recipe of any kind, or "". */
export async function problemOf(recipe, engines) {
  const kind = kindOf(recipe);
  if (kind === "thing") return findProblems(recipe)[0] ?? "";
  // A hero is drawn by the page: it hands in heroFiles().
  if (kind === "hero") return findProblems(recipe.hero)[0] ?? (engines.heroFiles ? "" : "a hero can only be packed on the Studio page");
  if (kind === "pixel") return engines.makeSheet(recipe).problems[0] ?? "";
  if (kind === "part") return (await engines.makePart(recipe)).problems[0] ?? "";
  const made = engines.validateSound(recipe);
  return made.ok ? "" : made.error;
}

/** The files of one item (names without folder) and the words its pack.json entry needs. */
async function itemFiles(recipe, name, engines, part) {
  const kind = kindOf(recipe);
  const files = [{ name: "recipe.json", bytes: json(recipe) }];
  const add = (file, bytes) => { files.push({ name: file, bytes }); return file; };
  const entry = {};
  if (kind === "thing") {
    const made = exportRecipe(recipe);
    made.meta.light = `${name}_strip_light.png`;
    entry.strip = add(`${name}_strip.png`, await pngBytes(made.strip));
    add(made.meta.light, await pngBytes(made.light));
    entry.meta = add(`${name}_strip.json`, json(made.meta));
    const sheet = makeTurnSheet(recipe, { directions: 8, scale: 2 });
    if (!sheet.problems.length) {
      add(`${name}_8way.png`, await pngBytes(sheet));
      add(`${name}_8way.json`, json(sheet.meta));
    }
    const print = await engines.thingModel(recipe);
    add(`${name}.stl`, print.stl);
    add(`${name}.glb`, print.glb);
  } else if (kind === "hero") {
    const made = await engines.heroFiles(recipe);
    entry.strip = add(`${name}_walk.png`, made.png);
    entry.meta = add(`${name}_walk.json`, json(made.meta));
    add(`${name}.glb`, made.glb);
  } else if (kind === "pixel") {
    const sheet = engines.makeSheet(recipe);
    entry.strip = add(`${name}.png`, await pngBytes(sheet));
    entry.meta = add(`${name}.json`, json(sheet.meta));
  } else if (kind === "part") {
    const made = part;
    add(`${name}.step`, text(made.files.step));
    add(`${name}.stl`, made.files.stl);
    add(`${name}.glb`, made.files.glb);
    entry.picture = add(`${name}.png`, await pngBytes(await engines.partPicture(recipe)));
    entry.note = `${made.size.join(" x ")} mm, ${made.grams} g in ${made.material.toUpperCase()}`;
  } else {
    const made = engines.render(recipe);
    if (!made.ok) throw new Error(made.error);
    entry.sound = add(`${name}.wav`, made.wav);
    entry.loop = Boolean(recipe.loop);
  }
  return { files, entry: { kind, ...entry } };
}

const nameOf = (recipe) => notDevice(String(recipe.name ?? recipe.kind ?? "thing").toLowerCase().replace(/[^a-z0-9_-]+/g, "_").slice(0, 32) || "thing");

/** { problems } or { problems: [], zip, items }. */
export async function buildPack(recipes, engines) {
  if (!Array.isArray(recipes) || !recipes.length || recipes.length > MAX_ITEMS) return { problems: [`a pack holds 1 to ${MAX_ITEMS} recipes`] };
  const problems = [], parts = []; // a machine part takes seconds: it is built once, for its problems and its files
  for (const [i, recipe] of recipes.entries()) {
    if (kindOf(recipe) === "part") parts[i] = await engines.makePart(recipe, { files: true });
    const problem = parts[i] ? parts[i].problems[0] : await problemOf(recipe, engines);
    if (problem) problems.push(`recipe ${i + 1} (${nameOf(recipe ?? {})}): ${problem}`);
  }
  if (problems.length) return { problems };
  const entries = [], items = [], used = new Set();
  for (const [i, recipe] of recipes.entries()) {
    let name = nameOf(recipe);
    for (let n = 2; used.has(name); n += 1) name = `${nameOf(recipe)}_${n}`;
    used.add(name);
    const { files, entry } = await itemFiles(recipe, name, engines, parts[i]);
    items.push({ name, folder: `items/${name}`, ...entry });
    for (const f of files) entries.push({ name: `items/${name}/${f.name}`, bytes: f.bytes });
  }
  entries.push({ name: "pack.json", bytes: json({ items }) });
  for (const [file, content] of Object.entries(engines.godot)) entries.push({ name: file, bytes: text(content) });
  return { problems: [], zip: zipBytes(entries), items };
}

/** Where each file of the Godot side comes from, as [path in the pack, path in the repository]. */
export const GODOT_FILES = [
  ["project.godot", "pack/project.godot.txt"], ["demo.tscn", "pack/demo.tscn.txt"], ["demo.gd", "pack/demo.gd"], ["README.md", "pack/README.md"],
  ["kit/sprite_stack.gd", "sprite_stack.gd"], ["kit/lit_stack.gd", "lit_stack.gd"], ["kit/lit_stack.gdshader", "lit_stack.gdshader"],
  ["kit/sheet_sprite.gd", "sheet_sprite.gd"],
];
