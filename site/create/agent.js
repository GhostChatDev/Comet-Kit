// The steps, the same for every tool: pick the way, plan, make, measure, look, correct (at most 3 tries).
// The AI is handed in as ask({ system, text, pictures, most }) -> { text, cost }, so a test, a key or another program can stand behind it.
import { parseAIAnswer } from "../ai-handoff.js";
import { listForAI, toolOf } from "../tools-list.js";
import { changes, keepSaid, sayLine, wrongLines } from "./facts.js";
import { guideOf, joined, makeAndMeasure } from "./makers.js";

export const TRIES = 3;
const FLAT = ["sprites", "sheet", "pixel", "painted", "song", "sound", "background"]; // a 3D model from a photo is no way out for these
const moments = ({ first }) => ` from four sides, and below that two moments of the walk and two of the move ${first === "idle" || first === "walk" ? "strike" : first}`;
/** What the thing measures now, so that "slower" and "taller" have a number to start from. */
const present = (facts) => { const list = Object.entries(facts ?? {}).filter(([k, v]) => (["number", "string"].includes(typeof v) || k === "wears and holds") && !/^seconds of|^speed of (?!walk|run)| of$|holds the ground|under the floor|not understood|stand still/.test(k)).slice(0, 40); return list.length ? `\nIt measures now: ${list.map(([k, v]) => `${k} ${v}`).join(", ")}.` : ""; };
const PICK = `You choose the tool for an idea. Answer with one JSON object only:
{"tool": "id", "why": "one short sentence in plain words"}
If the idea asks for several separate things, or for a whole small game or world, the tool is "pack": it makes each of them and puts them together.
If none can make it well (a likeness of a real person, a film-like creature, a brand or a character of somebody else), answer {"cannot": "one plain sentence why"}.
The tools:
`;
const readJSON = (text) => { const got = parseAIAnswer(text); return got.ok ? got.recipe : null; };

/** What the AI must know to write a plan and a recipe for one tool. */
export async function stepsFor(id) {
  const tool = toolOf(id), { text, factWords } = await guideOf(id);
  return `You make one thing with Comet Kit: ${tool.name}. You write a plan and a recipe, code builds it and measures it, and you correct what is wrong.

Answer with ONE JSON object and nothing else, also where the guide below asks for the recipe alone:
{"plan": [{"says": "two holes of 5.5 mm", "fact": "hole 5.5", "want": 2}], "recipe": {...}}
- plan: 3 to 8 short lines of what must be true: sizes, counts, colours, names. First one line for everything the person said that a fact below can show; a plan that leaves out what was asked for proves nothing. "says" is for the person, in plain words. "want" is a number, true or false, a word, or [least, most]. Add "guessed": true to every line the person did not say, and guess only what the recipe can steer. Add "give": 0.5 where a small difference is fine.
- "fact" is one of: ${factWords}. Write no line for what is not in this list.
- Always checked, leave them out: ${tool.checks.map((c) => c.says).join("; ")}.
- A "name" has only letters, numbers, _ and -, at most 40.
- If this tool can not make it well, answer {"cannot": "one plain sentence why"} instead of a poor one.

The guide of the recipe:
${text}`;
}

/** The place where the page or the MCP server asks which tool it is. { id, why } or { stop } */
export async function pick(idea, { ask, only, pictures = [] }) {
  if (only) return { id: only, why: "You chose it.", cost: 0 };
  const { text, cost = 0 } = await ask({ system: PICK + listForAI(), text: idea, pictures, most: 400 }), got = readJSON(text);
  if (got?.cannot) return { stop: String(got.cannot), picture: true, cost };
  return toolOf(got?.tool) ? { id: got.tool, why: String(got.why ?? "").slice(0, 200), cost } : { stop: "The AI did not name a tool. Say it in other words, or tap one of the small buttons.", cost };
}

/** A tool that this box can not run: what the person is told, never a made-up result. */
export function elsewhere(id, idea) {
  const tool = toolOf(id);
  if (joined.includes(id)) return null;
  return { stop: `${tool.name}: this is not joined to this box yet, so nothing was made. It has its own page.`, page: tool.page };
}

const better = (a, b) => !b || a.wrong < b.wrong || (a.wrong === b.wrong && a.at > b.at && !a.worse);
const words = (made) => `Measured by code:\n${made.lines.map((l) => `- [${l.ok === null ? "?" : l.ok ? "right" : "WRONG"}] ${l.ok && l.always ? l.says : sayLine(l)}`).join("\n")}${made.warnings?.length ? `\nNotes: ${made.warnings.join("; ")}` : ""}`;

/**
 * idea: a sentence. now: { id, recipe, plan, asked?, done?, opinion?, facts? } when the sentence changes a thing that is there; asked: every sentence so far.
 * tell(step) hears { at: "pick" | "write" | "make" | "measured" | "look", ... }. look(made) gives pictures for the AI, or nothing.
 * Gives { done, id, why, recipe, plan, made, tries, cost, opinion, changed, asked } or { stop, sentence?, page?, picture?, cost }.
 */
export async function create(idea, { ask, now = null, only = null, tell = () => {}, look = null, tries = TRIES, pictures: given = [] }) {
  let cost = 0, id = now?.id, why = "";
  const say = async (order) => { const got = await ask(order); cost += got.cost ?? 0; return got.text; };
  if (!now) {
    tell({ at: "pick" });
    const got = await pick(idea, { ask, only, pictures: given });
    cost += got.cost;
    if (got.stop) return { ...got, cost };
    ({ id, why } = got);
  }
  const away = elsewhere(id, idea);
  if (away) return { ...away, id, why, cost };
  if (id === "pack") return (await import("./several.js")).createGame(idea, { ask, now, why, cost, tell, look });
  tell({ at: "write", id, why });
  const asked = [...(now?.asked ?? []), idea], all = asked.map((s) => `"${s}"`).join(", then "), old = now?.done === false && now.opinion ? `\nBefore this change it was not good yet: ${now.opinion}` : "";
  const system = await stepsFor(id), begin = now ? `The thing now:\n${JSON.stringify({ plan: now.plan, recipe: now.recipe })}\n\nAsked for so far: ${all}.${old}${present(now.facts)}\nChange only this, and keep every other word of the recipe as it is: ${idea}\nIn the plan change only the lines this touches, and add a line for what is new. If all of it is already so, or can not go further, answer {"cannot": "one plain sentence why"}.` : `Make: ${idea}`;
  // When the AI stops answering halfway, what was built and paid for stays; before that, the error goes to the person.
  let broke = "";
  const answer = async (order) => { try { return readJSON(await say(order)); } catch (err) { if (!best) throw err; broke = err?.message || "the AI did not answer"; return null; } };
  let text = begin, pictures = given, best = null, plan = null, opinion = "", last = null, waiting = null;
  for (let at = 1; at <= tries; at += 1) {
    const got = waiting ?? await answer({ system, text, pictures, most: 6000 });
    if (broke) { opinion = `It was not corrected further. ${broke}`; break; }
    waiting = null; pictures = [];
    if (got?.cannot) { if (best) break; return { stop: now ? `Nothing was changed. ${got.cannot}` : String(got.cannot), picture: !now && !FLAT.includes(id), id, why, cost }; }
    const recipe = got?.recipe;
    await tell({ at: "make", id, why, try: at }); // a page draws this before the building takes all its time
    const made = recipe && typeof recipe === "object" ? await makeAndMeasure(id, recipe, plan ? keepSaid(plan, got.plan) : got.plan ?? now?.plan) : { problem: 'the answer was not one JSON object with "plan" and "recipe"' };
    last = { ...made, recipe };
    if (made.sentence) return { stop: made.problem, sentence: made.sentence, page: made.page, id, why, cost }; // it needs a computer: nothing was made
    if (made.problem) { text = `${begin}\n\nYour last answer could not be built: ${made.problem}\nYour recipe was: ${JSON.stringify(recipe ?? null)}\nSend the whole JSON object again with this mended, and nothing else changed.`; continue; }
    plan = made.plan;
    const one = { at, made, recipe, wrong: wrongLines(made.lines).length };
    await tell({ at: "measured", id, why, try: at, made, recipe });
    if (better(one, best)) { best = one; opinion = ""; }
    if (one.wrong) { text = `${begin}\n\nYour last answer: ${JSON.stringify({ plan: made.plan, recipe })}\n${words(made)}\nCorrect only the recipe so that every WRONG line becomes right. Lines the person said stay as they are. Never spoil the thing to please a guessed line: when the guess itself was wrong, put a better line in its place. Send the whole JSON object again.`; continue; }
    if (!look) break;
    const seen = await look(made, recipe);
    if (!seen?.length) break;
    tell({ at: "look", id, why, try: at });
    const view = await answer({ system, pictures: seen, most: 6000, text: `Asked for: ${all}.${old}\nYour answer: ${JSON.stringify({ plan: made.plan, recipe })}\n${words(made)}\nHere it is${{ pixel: ", its frames beside each other", sheet: ", once round it, and below that one move if it has any", sprites: ` from eight sides as they stand in "${made.show.first}", and below that moments of their moves`, background: " where the camera starts, and below that a walk further on", painted: " standing, walking, in a move and waving", hero: moments(made.show), moves: moments(made.show), person: made.show.first && made.show.first !== "idle" ? " from four sides, and four moments of the move in the second picture" : undefined, people: " from four sides, and below that the walk, the face and two moments of the strike" }[id] ?? " from several sides"}.\nThis time answer in another form than above. Judge the whole thing, also faults that were there before: is it clearly all that was asked for, would it work, with nothing hidden, floating, crossed or far too thin? Answer {"good": true, "opinion": "one honest sentence"}, or, when something is clearly wrong, {"good": false, "opinion": "what is wrong", "plan": [...], "recipe": {...}} with it mended. Is something missing that this tool does not have, answer {"good": false, "opinion": "what is missing"} alone.` });
    if (broke) { opinion = `Nobody looked at it. ${broke}`; best.poor = true; break; }
    opinion = String(view?.opinion ?? view?.cannot ?? "The AI gave no clear opinion, so look at it yourself.").slice(0, 300);
    best.poor = view?.good !== true; // only a clear yes is a yes
    if (!best.poor || !view?.recipe || at === tries) break;
    waiting = { plan: view.plan, recipe: view.recipe };
  }
  if (!best) return { stop: `It could not be built in ${tries} tries: ${last?.problem ?? "no answer"}`, picture: !FLAT.includes(id), id, why, cost };
  return { done: !best.wrong && !best.poor, id, why, recipe: best.recipe, plan: best.made.plan, made: best.made, tries: best.at, cost, opinion, asked, changed: now ? changes(now.recipe, best.recipe) : [] };
}

/** The same steps for copy and paste: one text that any AI app can answer. */
export async function textToCopy(idea, { id, now }) {
  return `${await stepsFor(id)}\n\n${now ? `The thing now:\n${JSON.stringify({ plan: now.plan, recipe: now.recipe })}\n\nChange only this, and keep everything else as it is.\n` : ""}Make: ${idea.trim().replace(/\s+/g, " ")}`;
}
