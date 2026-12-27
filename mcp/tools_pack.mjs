// make_pack: several recipes of any kind -> one ZIP that opens as a Godot project.
import fs from "node:fs";
import { buildPack, enginesFrom, GODOT_FILES, MAX_ITEMS } from "../site/pack.js";
import * as sheet from "../pixel/sheet.mjs";
import * as report from "../mech/report.mjs";
import * as build from "../mech/build.mjs";
import * as view from "../mech/view.mjs";
import * as model from "../mech/model.mjs";
import * as render from "../audio/render.mjs";
import * as sfx from "../audio/sfx.mjs";

export const packSpecs = [
  { name: "make_pack", description: "Put several recipes (3D things, pixel art, machine parts, sounds, songs) into one ZIP that opens as a Godot project. Example: {\"name\":\"starter\",\"recipes\":[{\"kind\":\"coin\"}]}", inputSchema: { type: "object", properties: { name: { type: "string", description: "Name of the ZIP" }, recipes: { type: "array", items: { type: "object" }, minItems: 1, maxItems: MAX_ITEMS } }, required: ["recipes"], additionalProperties: false } },
];

export function godotFiles() {
  return Object.fromEntries(GODOT_FILES.map(([to, from]) => [to, fs.readFileSync(new URL(`../${from}`, import.meta.url), "utf8")]));
}

export const nodeEngines = () => enginesFrom({ sheet, report, build, view, render, sfx, model }, godotFiles());

/** `write(fileName, bytes)` saves into the output folder and gives { path, size }. */
export async function runMakePack(args, base, write) {
  const made = await buildPack(args.recipes, nodeEngines());
  if (made.problems.length) return { problem: made.problems[0] };
  const file = write(`${base}.zip`, made.zip);
  return { text: JSON.stringify({ zipPath: file.path, sizeBytes: file.size, items: made.items.map((i) => `${i.name} (${i.kind})`), openWith: "unzip, then open the folder as a project in Godot 4.4 or newer" }) };
}
