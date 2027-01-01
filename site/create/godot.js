// What was made, as a Godot project, by the pack maker of the Studio (site/pack.js).
import { buildPack, enginesFrom, GODOT_FILES } from "../pack.js";
import { kit, kitText } from "./kit.js";

export async function godotZip(recipe) {
  const { heightCm: _, ...own } = recipe, files = { sheet: "pixel/sheet", report: "mech/report", build: "mech/build", view: "mech/view", render: "audio/render", sfx: "audio/sfx", model: "mech/model" };
  const engines = Object.fromEntries(await Promise.all(Object.entries(files).map(async ([k, f]) => [k, await kit(`${f}.mjs`)])));
  const inRepo = /\/site\/create\//.test(new URL(import.meta.url).pathname), godot = Object.fromEntries(await Promise.all(GODOT_FILES.map(async ([to, from]) => [to, await kitText(inRepo ? from : `godot/${from}`)])));
  const made = await buildPack([own], enginesFrom(engines, godot));
  if (made.problems.length) throw new Error(made.problems[0]);
  return made.zip;
}
