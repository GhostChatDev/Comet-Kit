// A socket for tools that live outside this repository, on the owner's computer. COMET_OWN_TOOLS names the folder of such a tool;
// without it, or with "off", there are none. The folder has a door.mjs with:
//   specs     what the tools are called and take, as in tools.mjs
//   limits    { name: milliseconds, or a function of the arguments that gives them }, for the slow ones
//   writes    the names of those that may also write into the game ("into" and "as")
//   run(name, args, { outDir, write, n, inGame, name })     { text, image } or { problem }; `name` is the one the person chose for a file in the game
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// The MCP server answers on stdout: what a door prints there would break the answers, so it goes to stderr.
async function quietly(work) {
  const write = process.stdout.write; process.stdout.write = (...a) => process.stderr.write(...a);
  try { return await work(); } finally { process.stdout.write = write; }
}

/** { specs, limits, run, problem }. A door that can not be opened is said, and the other tools work on. */
export async function ownTools(env = process.env) {
  const none = { specs: [], limits: {}, writes: [], run: async () => null, problem: "" }, folder = env.COMET_OWN_TOOLS;
  if (!folder || folder === "off") return none;
  const door = path.resolve(folder, "door.mjs");
  if (!fs.existsSync(door)) return { ...none, problem: `COMET_OWN_TOOLS names ${folder}, but there is no door.mjs in it.` };
  try {
    const { specs, limits, writes, run } = await quietly(() => import(pathToFileURL(door).href));
    if (typeof run !== "function" || !Array.isArray(specs)) throw new Error("door.mjs needs specs, a list, and run, a function");
    const bad = specs.findIndex((s) => typeof s?.name !== "string" || typeof s.description !== "string" || !s.inputSchema?.properties || typeof s.inputSchema.properties !== "object");
    if (bad >= 0) throw new Error(`tool ${bad + 1} (${specs[bad]?.name ?? "no name"}) needs a name, a description and an inputSchema with properties`);
    const names = new Set(specs.map((s) => s.name));
    return { specs, limits: limits ?? {}, writes: Array.isArray(writes) ? writes : [], problem: "", run: async (name, args, how) => (names.has(name) ? run(name, args, how) : null) };
  } catch (e) { return { ...none, problem: `The tools in ${folder} could not be loaded: ${e.message}` }; }
}
export const own = await ownTools();
