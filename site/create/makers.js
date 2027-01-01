// Which door belongs to which tool of tools-list.js, and the whole guide an AI gets for it. The same file serves the page and the MCP server.
import { toolOf } from "../tools-list.js";
import { judge, readPlan } from "./facts.js";
import { kit, kitText } from "./kit.js";

const DOORS = { part: () => import("./make-part.js"), thing: () => import("./make-thing.js"), pixel: () => import("./make-pixel.js"), sound: () => import("./make-sound.js"), person: () => import("./make-person.js"),
  hero: () => import("./make-hero.js"), moves: () => import("./make-hero.js"), people: () => import("./make-people.js"), painted: () => import("./make-painted.js"), song: () => import("./make-song.js"), house: () => import("./make-house.js"), crusher: () => import("./make-crusher.js"), sheet: () => import("./make-sheet.js"), sprites: () => import("./make-sprites.js"), background: () => import("./make-background.js"), pack: () => import("./make-game.js") };
export const joined = Object.keys(DOORS);
const GUIDES = {
  part: async () => `${await kitText("mech/GUIDE.md")}\nThe person sees it from minus y first: turn the side that matters there, a wall lies at plus y.`, pixel: () => kitText("pixel/GUIDE.md"),
  thing: async () => `${await kitText("RECIPES.md")}\nOne more field, beside "name": "heightCm", how tall the finished thing is in centimetres, 1 to 30 (10 when left out).`,
  sound: async () => (await kit("audio/prompt.mjs")).buildPrompt({ kind: "sword", seed: 7 }).split("\nMy current recipe:")[0].trim(),
  person: async () => (await import("../facet/person-guide.js")).personGuide() + (await import("./make-person.js")).moreGuide,
};

/** Rules of the recipe, and the facts a plan may name. */
export async function guideOf(id) {
  if (!DOORS[id]) throw new Error(`"${id}" is not joined to this box yet`);
  const { factWords, guide } = await DOORS[id](), text = await (GUIDES[id] ?? guide)();
  return { text, factWords };
}

/** Makes it and holds it against the plan and the checks of its tool: { problem } or { facts, lines, files, show, size, triangles, warnings }. */
export async function makeAndMeasure(id, recipe, rawPlan = []) {
  const tool = toolOf(id);
  if (!DOORS[id]) return { problem: tool ? `"${tool.name}" is not joined to this box yet` : `there is no tool "${id}"` };
  let made;
  try { made = await (await DOORS[id]()).make(recipe); } catch (err) { made = { problem: err?.message || "it could not be built" }; }
  if (made.problem) return made;
  const { plan, problems } = readPlan(rawPlan), own = tool.checks.filter((c) => !plan.some((p) => p.fact === c.fact));
  // A maker may doubt a line whose words promise more than its fact can show.
  const said = (await judge(plan, made.find)).map((l) => { const no = made.doubt?.(l); return no ? { ...l, ok: false, got: no } : l; });
  return { ...made, plan, planProblems: problems, lines: [...said, ...(await judge(own, made.find)).map((l) => ({ ...l, always: true }))] };
}
