// A socket for tools that live outside this repository, on the owner's computer. COMET_OWN_TOOLS names the folder of such a tool;
// without it, or with "off", there are none. The folder has a door.mjs with:
//   specs     what the tools are called and take, as in tools.mjs
//   limits    { name: milliseconds }, for the slow ones
//   run(name, args, { outDir, write, n })     { text, image } or { problem }
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** { specs, limits, run, problem }. A door that can not be opened is said, and the other tools work on. */
export async function ownTools(env = process.env) {
  const none = { specs: [], limits: {}, run: async () => null, problem: "" }, folder = env.COMET_OWN_TOOLS;
  if (!folder || folder === "off") return none;
  const door = path.resolve(folder, "door.mjs");
  if (!fs.existsSync(door)) return { ...none, problem: `COMET_OWN_TOOLS names ${folder}, but there is no door.mjs in it.` };
  try {
    const { specs, limits = {}, run } = await import(pathToFileURL(door).href), names = new Set(specs.map((s) => s.name));
    return { specs, limits, problem: "", run: async (name, args, how) => (names.has(name) ? run(name, args, how) : null) };
  } catch (e) { return { ...none, problem: `The tools in ${folder} could not be loaded: ${e.message}` }; }
}
export const own = await ownTools();
