// The door to the painted people (painted/people/): what is worn and how the joints move is measured here; the pictures are painted in the browser (painted-show.js).
import { paintedGuide, readPainted } from "../ai-guides.js";
import { kit } from "./kit.js";

const LABEL = { stand: "Stand", walk: "Walk", run: "Run", strike: "Strike", hit: "Get hit", wave: "Wave" }, PLAYED = { stand: "idle", hit: "hurt" }, MOMENTS = 24;
const load = (name) => kit(`painted/people/${name}.js`);
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Percent of a walk in which one foot goes back with the ground, as evenly as the page moves the ground. */
function holds(person, text, stride) {
  const at = Array.from({ length: MOMENTS + 1 }, (_, i) => person(text, "walk", i / MOMENTS).bones), step = stride / MOMENTS;
  let good = 0;
  for (let i = 1; i <= MOMENTS; i += 1) if (["nearLeg", "farLeg"].some((leg) => Math.abs(at[i][leg].ankle[0] - at[i - 1][leg].ankle[0] + step) < step * 0.35)) good += 1;
  return Math.round((100 * good) / MOMENTS);
}

export async function make(recipe) {
  const got = readPainted(recipe);
  if (got.problem) return got;
  const [{ readRecipe, writeRecipe, WORDS }, { person }, { framesOf }, { strideFor }] = await Promise.all(["recipe", "person", "moves", "sheet"].map(load));
  const { pixel = false, show = "stand" } = recipe, own = Object.fromEntries(Object.entries(recipe).filter(([k]) => !["pixel", "show", "name"].includes(k)));
  if (!Object.hasOwn(LABEL, show)) return { problem: `there is no move "${String(show).slice(0, 30)}" to show; there are ${Object.keys(LABEL).join(", ")}` };
  const r = readRecipe(readPainted(own).text), text = writeRecipe(r), still = person(text).bones, clips = Object.keys(LABEL), warnings = [...r.warnings], file = r.who.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "person";
  const moving = clips.filter((clip) => Array.from({ length: 8 }, (_, i) => person(text, clip, i / 8).bones).some((J, _, all) => ["near", "far"].some((s) => far(J[s].wrist, all[0][s].wrist) > 1) || far(J.chin, all[0].chin) > 0.5));
  const facts = { age: r.age, hands: ["near", "far"].filter((s) => still[s]?.wrist.every(Number.isFinite)).length, moves: clips.map((c) => PLAYED[c] ?? c), "how many moves": clips.length, "moves that stand still": clips.length - moving.length, "walk holds the ground": holds(person, text, strideFor(text, "walk")), "words not understood": warnings.length, "pixel art": pixel === true, "pictures in all": clips.reduce((n, c) => n + framesOf(r, c).ticks.length, 0), "plays first": PLAYED[show] ?? show };
  for (const [word, [colour, usual]] of Object.entries(WORDS)) {
    const on = r[word].on || usual !== null;
    facts[word] = !on ? "none" : r[word].style ?? "yes"; if (r[word].with.length) for (const more of r[word].with) facts[more] = true;
    if (colour || r[word].colour) facts[`${word} colour`] = on ? r[word].colour : undefined;
  }
  for (const word of ["apron", "belt", "scarf"]) if (r[word].on) facts[word] = r[word].style ?? "yes";
  const made = async (all) => (await import("./painted-show.js")).filesOf({ text, pixel }, file, all);
  return { facts, size: `${facts["pictures in all"]} pictures, ${clips.length} moves`, warnings, show: { kind: "painted", text, pixel: pixel === true, first: show, moves: clips.map((c) => [c, LABEL[c]]) },
    files: { PNG: [`${file}.png`, async () => (await made()).png], JSON: [`${file}.json`, async () => (await made()).json] }, find: (fact) => facts[fact] };
}
export async function guide() {
  const { WORDS } = await load("recipe");
  return `${paintedGuide(WORDS, "").split("\n\nMy person now:")[0]}

Two more fields, both may be left out:
- pixel: true paints the same person as pixel art.
- show: the move that is played first: ${Object.keys(LABEL).join(", ")}. All of them are always there.
Seen from the side, in 2D. There is nothing outside these words: if what the person is about is missing, say that you can not make it.`;
}
export const factWords = 'age, hair, beard, hat, top, legs, apron, belt, scarf, shoes, item, other, build, mood (the style word, "yes", or "none"), "top colour" and the same for the others (#rrggbb), glasses, freckles, lashes (true), moves, "pixel art" (true or false), "plays first"';
