// The door to the direction sheets and strips: a 3D thing as a sprite from 4 or 8 sides, or as one strip that turns to any angle.
import { directionSheet, cellSize, blankPicture, dayTint, drawStill, stillSource } from "../lit-still.js";
import { pngBytes } from "../png.js";
import { exportRecipe } from "../recipe-export.js";
import { findProblems } from "../recipe-rules.js";
import { FACINGS, makeTurnSheet } from "../turn-sheet.js";
import { kitText } from "./kit.js";

const FIELDS = ["kind", "name", "of", "directions", "scale", "hour", "shadow", "outline"], isMap = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v), STEPS = 24;
let list = null;
/** The ready things: { name: path of its recipe }. */
const ready = () => (list ??= Promise.all(["templates", "templates/wishes"].map(async (folder) => JSON.parse(await kitText(`${folder}/index.json`)).templates.map((t) => [t.name, { file: `${folder}/${t.name}/recipe.json`, title: t.title }]))).then((all) => Object.fromEntries(all.flat().reverse()), (err) => { list = null; throw err; }));
async function thingOf(of) {
  if (isMap(of)) return { thing: of };
  const all = await ready(); if (!Object.hasOwn(all, of)) return { problem: `there is no ready thing "${String(of).slice(0, 30)}"; there are ${Object.keys(all).sort().join(", ")}. Or give "of" a whole 3D recipe` };
  return { thing: JSON.parse(await kitText(all[of].file)) };
}
const label = (word) => (word ? String(word)[0].toUpperCase() + String(word).slice(1).replaceAll("_", " ") : "Still");

/** In how many cells nothing is drawn, and in how many a drawing touches the rim and may be cut off. */
function cellsOf({ rgba, width, meta }) {
  const [w, h] = meta.cell; let empty = 0, cut = 0, pictures = 0;
  for (const row of meta.rows) for (let f = 0; f < row.frames; f += 1, pictures += 1) {
    let drawn = 0, rim = 0;
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (rgba[((row.y + y) * width + f * w + x) * 4 + 3] > 200) { drawn += 1; if (!x || !y || x === w - 1 || y === h - 1) rim += 1; }
    if (!drawn) empty += 1; if (rim) cut += 1;
  }
  return { empty, cut, pictures };
}
async function stripOf(thing, file, look) {
  const made = exportRecipe(thing), { meta } = made, scale = look.scale, source = stillSource(made), cell = cellSize(meta, scale), tint = dayTint(look.hour), frames = meta.frames ?? 1, clips = Object.keys(meta.clips ?? meta.states ?? {});
  const picture = (way, _, frame) => { const out = blankPicture(cell.width, cell.height); drawStill(out, source, (way * 2 * Math.PI) / STEPS, scale, cell.footX, cell.footY, { frame, tint, shadow: look.shadow, outline: look.outline }); return out; };
  const round = directionSheet(made, { directions: 8, scale: 1, shadow: false }), seen = cellsOf({ rgba: round.data, width: round.width, meta: { cell: [round.cell.width, round.cell.height], rows: [{ y: 0, frames: 8 }] } });
  const facts = { directions: "any", "missing directions": 0, slices: meta.count, width: meta.slice_w, depth: meta.slice_h, moves: clips, pictures: frames, "empty frames": seen.empty, "cut at the edge": seen.cut };
  return { facts, size: `${meta.count} slices of ${meta.slice_w} x ${meta.slice_h} dots${frames > 1 ? `, ${frames} pictures` : ""}`, show: { kind: "sheet", ways: STEPS, cell: [cell.width, cell.height], moves: [["turn", "Turn"]], first: "turn", frames: () => frames, fps: meta.fps ?? 8, picture },
    files: { PNG: [`${file}_strip.png`, await pngBytes(made.strip)], Light: [`${file}_strip_light.png`, await pngBytes(made.light)], JSON: [`${file}_strip.json`, `${JSON.stringify(meta, null, 1)}\n`], Godot: [`${file}-godot.zip`, async () => (await import("./godot.js")).godotZip(thing)] } };
}

export async function make(recipe) {
  if (!isMap(recipe) || recipe.kind !== "sheet") return { problem: 'this is not a sheet: it should begin with "kind": "sheet"' };
  const { directions = 8, scale = 2, hour = 12, shadow = false, outline = true } = recipe, look = { directions, scale, hour, shadow, outline }, warnings = Object.keys(recipe).filter((k) => !FIELDS.includes(k)).map((k) => `"${k}" is no field of a sheet`);
  if (![4, 8, "any"].includes(directions)) return { problem: '"directions" is 4, 8 or "any"' };
  if (!Number.isInteger(scale) || scale < 1 || scale > 8) return { problem: '"scale" is a whole number from 1 to 8' };
  if (typeof hour !== "number" || hour < 0 || hour > 24) return { problem: '"hour" is a number from 0 to 24' };
  const { thing, problem } = await thingOf(recipe.of); if (problem) return { problem };
  const bad = findProblems(thing)[0]; if (bad) return { problem: bad };
  const file = String(recipe.name || thing.name).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "thing";
  const finish = (made) => ({ ...made, warnings, find(fact) {
    const part = (word) => thing.parts.filter((p) => !p.cut && String(p.name).toLowerCase().replaceAll("_", " ").includes(word.trim().toLowerCase())), paint = (c) => String(thing.palette?.[c] ?? c).toLowerCase();
    if (fact.startsWith("has ")) return part(fact.slice(4)).length > 0;
    if (fact.endsWith(" colour")) { const of = part(fact.slice(0, -7)); return of.length ? [...new Set(of.map((p) => paint(p.colour)))] : undefined; }
    return { ...made.facts, hour, "words not understood": warnings.length, of: typeof recipe.of === "string" ? recipe.of : thing.name }[fact];
  } });
  if (directions === "any") return finish(await stripOf(thing, file, look));
  const sheet = makeTurnSheet(thing, look); if (sheet.problems.length) return { problem: sheet.problems[0] };
  const { meta, rgba, width, height } = sheet, [w, h] = meta.cell, seen = cellsOf(sheet), clips = [...new Set(meta.rows.map((r) => r.clip))], views = FACINGS[directions], rowOf = (way, clip) => meta.rows.find((r) => r.view === views[way] && r.clip === clip);
  const facts = { directions: new Set(meta.rows.map((r) => r.view)).size, "missing directions": clips.length * directions - meta.rows.length, width: w, height: h, moves: clips.filter(Boolean), pictures: seen.pictures, "empty frames": seen.empty, "cut at the edge": seen.cut };
  const picture = (way, clip, frame) => { const row = rowOf(way, clip), out = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y += 1) { const from = ((row.y + y) * width + frame * w) * 4; out.set(rgba.subarray(from, from + w * 4), y * w * 4); } return { data: out, width: w, height: h }; };
  const png = await pngBytes({ rgba, width, height }), json = `${JSON.stringify({ ...meta, name: file }, null, 1)}\n`;
  return finish({ facts, size: `${directions} directions, ${seen.pictures} pictures of ${w} x ${h} dots`, show: { kind: "sheet", ways: directions, cell: [w, h], moves: clips.map((c) => [c ?? "", label(c)]), first: clips[0] ?? "", frames: (clip) => rowOf(0, clip || null).frames, fps: meta.rows[0].fps, picture: (way, clip, frame) => picture(way, clip || null, frame) },
    files: { PNG: [`${file}.png`, png], JSON: [`${file}.json`, json], Godot: [`${file}-godot.zip`, async () => (await import("./sheet-pack.js")).sheetZip({ png, json, name: file })] } });
}
export const guide = async () => `You turn a 3D thing into pictures for a 2D game. A sheet is JSON. Reply with one JSON object only, no other words.

{"kind": "sheet", "of": "barn", "directions": 8, "scale": 2}

- of: the name of a ready thing, or a whole 3D recipe, written as below. The ready things: ${Object.entries(await ready()).sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, { title }]) => (title && title.toLowerCase() !== name.replaceAll("_", " ") ? `${name} (${title.toLowerCase()})` : name)).join(", ")}.
- directions: 4 or 8 pictures round the thing (a sheet), or "any": one strip of slices that a game turns to every angle by itself.
- scale: how many dots one block becomes, 1 to 8 (2 when left out). A sheet is at most 4096 dots wide and high.
- hour: 0 to 24, the light of that hour (12 when left out): 18.5 is dusk, 22 is night, when everything is dark and blue and only lamps shine.
- shadow: true puts a shadow on the ground (false when left out). outline: false leaves the dark line away.
What turns or opens in the recipe is drawn in every picture of its move, from every side. People are not made here: for people in eight directions there is another tool.
Take a ready thing when it is what was asked for. Only for something else, or for other colours, write a whole recipe in "of":

${await kitText("RECIPES.md")}`;
export const factWords = 'of (the name of the thing), directions (4, 8 or "any"), width and height (dots of one picture), pictures (all of them), moves (a name in the list), slices (only for a strip), hour (0 to 24), "has scarf" (true when a part is named so), "scarf colour" (#rrggbb of the part named so). Write a line for every colour and part the person named';
