// Several things from one sentence: the AI makes a list, each thing goes through its own maker with its own plan, and all of them go into one small game.
// One that fails does not stop the others; it is named. The AI is handed in as in agent.js.
import { parseAIAnswer } from "../ai-handoff.js";
import { create } from "./agent.js";
import { changes, sayLine, wrongLines } from "./facts.js";
import { LIST } from "./game-guide.js";
import { readGame, STYLES } from "./game-rules.js";
import { factWords } from "./make-game.js";
import { makeAndMeasure } from "./makers.js";

const json = (text) => { const got = parseAIAnswer(text); return got.ok ? got.recipe : null; }, low = (v) => String(v).toLowerCase(), map = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const PLAN = `Also "plan": one line for each thing that was asked for, {"says": "a cow", "fact": "has cow", "want": true}, and for what was said about it. "fact" is one of: ${factWords}. Write no line for what is not in this list.`;
export const LISTING = `You plan a small 3D game. You write only the list; another step makes each thing by its own tool. Answer with ONE JSON object and nothing else:
{"kind": "game", "name": "Small farm", "style": "low", "colours": ["#a8483c", "#e8d9b8"], "ground": "#7ea65a", "things": [{"name": "cow", "role": "animal", "tool": "thing", "tall": 1.5, "say": "a white cow with brown spots, horns and a bell"}], "plan": [...]}
- say: one full sentence that tells the maker of this thing what to make, with all the person said about it. It hears nothing else. A song that goes on for ever says so.
- ${PLAN}
${LIST}
If a small 3D world is not what the person wants (a flat 2D game, a likeness, a brand), answer {"cannot": "one plain sentence why"}.`;
const CHANGING = `You change a small 3D game. You write only what changes; other steps make it. Answer with ONE JSON object and nothing else, and leave out what stays:
{"change": [{"name": "barn", "say": "make the roof blue"}], "add": [{"name": "hen", "role": "animal", "tool": "thing", "tall": 0.4, "say": "a small white hen"}], "remove": ["cart"], "place": [{"name": "tree", "at": [4, -8], "turn": 0, "tall": 6}], "ground": "#7ea65a", "untrue": ["a red barn"], "plan": [...]}
- change: the thing itself is changed by this sentence; whatever the sentence does not name stays as it is. place: only where it stands, how it is turned and how tall it is.
- add: as in the list of a game. ${PLAN} In it write only lines for what is new or other than before; a line with the same fact takes the place of the old one.
- untrue: the "says" of every older plan line that is no longer right after this wish, word for word; none when all still hold.
${LIST}
If it can not be done, answer {"cannot": "one plain sentence why"}.`;
/** What the maker of one thing is told beside its sentence, so that all look made by one hand. */
const manner = (game, one) => (["background", "song", "sound"].includes(one.tool) ? "" : ` It belongs to a small game (${STYLES[game.style].says}).${one.tool === "house" ? ` Its "look" is "${STYLES[game.style].tools.house}".` : ""}${game.colours.length ? ` Use these colours wherever they fit: ${game.colours.join(", ")}.` : ""}${one.tall ? ` In the game it stands ${one.tall} m tall; the game brings it to that height, so give it the right proportions.` : ""}${one.role === "animal" ? " It looks to the front (high y)." : ""}${one.role === "player" ? " The person who plays steers it." : ""}`);

/** The plan after a further sentence: what was said last counts. Of the older lines go those of things that were taken away, those with the same fact as a new one, and those the wish made untrue. */
function newest(old, fresh, gone, untrue) {
  const facts = new Set(fresh.filter(map).map((l) => low(l.fact))), over = new Set((Array.isArray(untrue) ? untrue : []).map(low)), about = (l) => { const own = /^has (.+)$|^(.+?): /.exec(low(l.fact)); return own && (own[1] ?? own[2]); };
  return [...old.filter((l) => !gone.has(about(l)) && !facts.has(low(l.fact)) && !over.has(low(l.says))), ...fresh];
}
/** Makes one thing by its words, or changes the one that is there: the thing with its recipe, or { why } when it did not work. */
async function one(game, thing, { ask, look, tell, before = null }) {
  try {
    const got = await create(`${thing.say}${before ? "" : manner(game, thing)}`, { ask, look, only: thing.tool, now: before && { id: before.tool, recipe: before.recipe, plan: before.plan ?? [], asked: before.say ? [before.say] : [] }, tell: (step) => (step.at === "pick" ? null : tell({ ...step, ...(step.why === undefined ? {} : { why: "" }), of: thing.name })) });
    if (got.stop) return { why: got.sentence ? `${got.stop} ${got.sentence}` : got.stop, cost: got.cost };
    return { cost: got.cost, made: got.made, thing: { ...thing, recipe: got.recipe, plan: got.plan } };
  } catch (err) { return { why: err?.message || "it could not be made", cost: 0 }; }
}

/** Asks for the list, and a second time when it has a slip. Gives { list } or { stop }. */
async function listed(ask, system, text, check) {
  let wrong = "", last = null;
  for (let i = 0; i < 2; i += 1) {
    const got = await ask({ system, text: wrong ? `${text}\n\nYour last answer had a slip: ${wrong}\nIt was: ${JSON.stringify(last)}\nSend the whole JSON object again with this mended.` : text, most: 4000 }); last = json(got.text);
    if (last?.cannot) return { stop: String(last.cannot) };
    wrong = last ? check(last) : "it was not one JSON object"; if (!wrong) return { list: last };
  }
  return { stop: `The list of the game did not come out: ${wrong}. Say it in other words.` };
}

/** The same answer as create() in agent.js gives, for the tool "pack". tell() also hears { at: "list", things } and { at: "thing", name, number, of }. */
export async function createGame(idea, { ask, now = null, why = "", cost: paid = 0, tell = () => {}, look = null }) {
  let cost = paid; const count = async (order) => { const got = await ask(order); cost += got.cost ?? 0; return got; }, asked = [...(now?.asked ?? []), idea];
  tell({ at: "write", id: "pack", why });
  const old = now?.recipe, has = new Map((old?.things ?? []).map((t) => [low(t.name), t])); let game, plan, jobs, missing = [];
  if (!now) {
    const { list, stop } = await listed(count, LISTING, `Make: ${idea}`, (l) => readGame({ ...l, plan: undefined }, { bare: true }).problem ?? (l.things.some((t) => typeof t.say !== "string" || !t.say.trim()) ? 'every thing needs "say"' : "")); if (stop) return { stop, id: "pack", why, cost };
    ({ game } = readGame(list, { bare: true })); plan = list.plan; jobs = game.things.map(({ recipe: _, plan: __, ...t }) => ({ thing: t })); game = { ...game, things: [], missing: [] };
  } else {
    const short = old.things.map(({ recipe: _, plan: __, ...t }) => t), { list, stop } = await listed(count, CHANGING, `The game now:\n${JSON.stringify({ ...old, things: short })}\nIts plan: ${JSON.stringify(now.plan)}\nAsked for so far: ${asked.map((s) => `"${s}"`).join(", then ")}.\nChange only this: ${idea}`, (l) => wrongChange(l, old, has)); if (stop) return { stop: `Nothing was changed. ${stop}`, id: "pack", why, cost };
    const gone = new Set((list.remove ?? []).map(low)), put = new Map((list.place ?? []).map((p) => [low(p.name), p])), anew = new Map((list.change ?? []).map((c) => [low(c.name), c.say]));
    const stay = old.things.filter((t) => !gone.has(low(t.name))).map((t) => { const p = put.get(low(t.name)); return p ? { ...t, ...Object.fromEntries(["at", "turn", "tall"].filter((k) => p[k] !== undefined).map((k) => [k, p[k]])) } : t; });
    game = { ...old, ...(list.ground ? { ground: list.ground } : {}), things: stay, missing: [] }; missing = (old.missing ?? []).filter((m) => !gone.has(low(m.name)) && !(list.add ?? []).some((a) => low(a.name) === low(m.name)));
    plan = newest(now.plan ?? [], Array.isArray(list.plan) ? list.plan : [], gone, list.untrue); jobs = [...stay.filter((t) => anew.has(low(t.name))).map((t) => ({ thing: { ...t, say: anew.get(low(t.name)) }, before: t })), ...(list.add ?? []).map((thing) => ({ thing }))];
  }
  await tell({ at: "list", things: jobs.map((j) => j.thing.name) });
  for (const [i, { thing, before }] of jobs.entries()) {
    await tell({ at: "thing", name: thing.name, number: i + 1, of: jobs.length });
    const got = await one(game, thing, { ask, look, tell, before }); cost += got.cost;
    if (got.thing) { const done = before ? { ...got.thing, say: `${before.say ? `${before.say}; ` : ""}${thing.say}`.slice(0, 600) } : got.thing; game.things = before ? game.things.map((t) => (t === before ? done : t)) : [...game.things, done]; } else if (before) { missing.push({ name: `the change of ${thing.name}`, why: got.why }); } else missing.push({ name: thing.name, why: got.why });
    await tell({ at: "ready", name: thing.name, made: got.made ?? null, why: got.why });
  }
  game.missing = missing; await tell({ at: "make", id: "pack", why, try: 1 });
  let made = await makeAndMeasure("pack", game, plan); if (made.problem) return { stop: made.problem, id: "pack", why, cost };
  await tell({ at: "measured", id: "pack", why, try: 1, made, recipe: game });
  let opinion = "", poor = false; const seen = look ? await look(made, game) : null;
  if (seen?.length) try {
    tell({ at: "look", id: "pack", why, try: 1 });
    const view = json((await count({ system: 'You look at a small 3D game world that code has built. Answer with ONE JSON object: {"good": true or false, "opinion": "one or two honest sentences for the person", "place": [{"name": "tree", "at": [metres to the right, metres to the front], "turn": degrees, "tall": metres}], "ground": "#rrggbb"}. "place" and "ground" only when something is hidden, far too big or small, or turned away; the camera looks from the front, the player begins at [0, 4], what is behind has a negative second number. Nothing else can be changed here.', pictures: seen, most: 1200,
      text: `Asked for: ${asked.map((s) => `"${s}"`).join(", then ")}.\nWhere everything stands: ${JSON.stringify(made.show.world.placed.map((p) => ({ name: p.name, at: p.at, turn: p.turn, tall: Number((p.size.height * p.scale).toFixed(2)) })))}\nMeasured:\n${made.lines.map((l) => `- ${l.ok === false ? "WRONG " : ""}${sayLine(l)}`).join("\n")}` })).text);
    opinion = String(view?.opinion ?? "The AI gave no clear opinion, so look at it yourself.").slice(0, 300); poor = view?.good !== true;
    const put = new Map((Array.isArray(view?.place) ? view.place : []).filter(map).map((p) => [low(p.name), p]));
    if (put.size || view?.ground) { const moved = { ...game, ground: view.ground ?? game.ground, things: game.things.map((t) => { const p = put.get(low(t.name)); return p ? { ...t, ...Object.fromEntries(["at", "turn", "tall"].filter((k) => p[k] !== undefined).map((k) => [k, p[k]])) } : t; }) }, again = await makeAndMeasure("pack", moved, plan); if (!again.problem && wrongLines(again.lines).length <= wrongLines(made.lines).length) { game = moved; made = again; poor = false; opinion += " It was then set right as the AI said, and not looked at again."; } }
  } catch (err) { opinion = `Nobody looked at it: ${err?.message ?? "no answer"}`; }
  return { done: !wrongLines(made.lines).length && !poor, id: "pack", why, recipe: game, plan: made.plan, made, tries: 1, cost, opinion, asked, changed: now ? changes(old, game) : [] };
}
/** The first slip in a wanted change, or "". */
function wrongChange(l, old, has) {
  for (const key of ["change", "add", "remove", "place"]) if (l[key] !== undefined && !Array.isArray(l[key])) return `"${key}" is a list`;
  for (const c of [...(l.change ?? []), ...(l.place ?? [])]) if (!map(c) || !has.has(low(c.name))) return `there is no "${c?.name}" in the game; there are ${[...has.values()].map((t) => t.name).join(", ")}`;
  for (const c of l.change ?? []) if (typeof c.say !== "string" || !c.say.trim()) return `"${c.name}" needs "say"`;
  for (const n of l.remove ?? []) if (!has.has(low(n))) return `there is no "${n}" to take away`;
  if ((l.add ?? []).some((a) => typeof a?.say !== "string")) return 'every new thing needs "say"';
  const gone = new Set((l.remove ?? []).map(low)), put = new Map((l.place ?? []).map((p) => [low(p.name), p]));
  if (!["change", "add", "remove", "place"].some((k) => l[k]?.length) && !l.ground) return "nothing in it changes anything";
  return readGame({ ...old, ground: l.ground ?? old.ground, things: [...old.things.filter((t) => !gone.has(low(t.name))).map((t) => ({ ...t, ...put.get(low(t.name)), name: t.name })), ...(l.add ?? [])] }, { bare: true }).problem ?? "";
}
