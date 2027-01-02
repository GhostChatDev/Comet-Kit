// The door to the low poly people (site/facet/): the model with its bones and moves, and what can be measured on it.
import { fileOf } from "../facet/hero.js";
import { makePerson } from "../facet/person-make.js";
import { buildWith, MORE, USUAL } from "./person-more.js";
import { fileName } from "../plain-name.js";

const WORN = ["hair", "hat", "top", "legs", "shoes", "over", "bag", "beard", "glasses", "left", "right"];
const LABEL = { idle: "Stand", walk: "Walk", strike: "Strike", ...MORE };
export async function make(given) {
  const { moves: more = [], show = "idle", ...recipe } = given ?? {}, got = makePerson(recipe);
  if (got.problem) return got;
  if (!Array.isArray(more) || more.some((m) => !Object.hasOwn(LABEL, m))) return { problem: `"moves" is a list of further moves; there are ${Object.keys(MORE).join(", ")}` };
  const extra = [...more, ...(USUAL.includes(show) ? [] : [show])];
  if (!Object.hasOwn(LABEL, show)) return { problem: `there is no move "${String(show).slice(0, 30)}" to show; there are ${Object.keys(LABEL).join(", ")}` };
  const made = await buildWith(got.person, extra), worn = got.recipe, glb = await fileOf(made, worn.name), { positions } = made.mesh, name = fileName(worn.name, "person", "-");
  let low = Infinity, high = -Infinity;
  for (let i = 1; i < positions.length; i += 3) { low = Math.min(low, positions[i]); high = Math.max(high, positions[i]); }
  const held = new Map();
  for (const own of made.mesh.weights) for (const [bone, share] of own) if (share > 0.5) held.set(bone, (held.get(bone) ?? 0) + 1);
  const moving = made.moves.filter((m) => m.tracks.some((t) => { const n = t.path === "rotation" ? 4 : 3; return Array.from(t.values).some((v, i) => Math.abs(v - t.values[i % n]) > 0.01); })).map((m) => m.name);
  // How many of his own heads he is tall: from the ground to the crown, over chin to crown.
  const head = got.person.frame.head, crown = head.at[1] + head.high;
  const facts = { height: Number(crown.toFixed(2)), "height with hair and hat": Number((high - low).toFixed(2)), heads: Number((crown / head.high).toFixed(1)), body: worn.body, build: worn.build, hands: ["hand_l", "hand_r"].filter((b) => held.get(b)).length, "stands on the floor": Math.abs(low) < 0.02,
    moves: moving, "how many moves": moving.length, "moves that stand still": made.moves.length - moving.length, "plays first": show, "words not understood": got.warnings.length, colours: made.report.colours, bones: made.report.bones, triangles: made.report.triangles };
  for (const place of WORN) facts[place] = worn[place]?.style ?? "none";
  for (const place of ["belt", "scarf"]) facts[place] = worn[place] ? "yes" : "none";
  return { facts, size: `${facts.height} m tall, ${facts.heads} heads`, triangles: made.report.triangles, warnings: got.warnings, show: { kind: "person", made, glb, first: show, moves: made.moves.map((m) => [m.name, LABEL[m.name]]) }, files: { GLB: [`${name}.glb`, glb], Godot: [`${name}-godot.zip`, async () => { const [{ godotOf }, { factsOf }] = await Promise.all([import("./make-hero.js"), import("./moving-facts.js")]); return godotOf(glb, factsOf(glb).facts); }] },
    find: (fact) => (/^(hair|hat|top|legs|shoes|over|scarf|belt|skin|eyes) colour$/.test(fact) ? (typeof worn[fact.split(" ")[0]] === "string" ? worn[fact.split(" ")[0]] : worn[fact.split(" ")[0]]?.colour) : Object.hasOwn(facts, fact) ? facts[fact] : undefined) };
}
export const factWords = `height (metres, to the crown), heads (how many heads tall), body, build, ${WORN.join(", ")} (the style word, or "none"; left and right are the hands), belt, scarf ("yes" or "none"), "hair colour", "top colour", "over colour", "legs colour", "hat colour" (#rrggbb), moves, "plays first"`;
export const moreGuide = `\nTwo more fields, both may be left out: "moves": further moves beside idle, walk and strike, a list of ${Object.keys(MORE).join(", ")}; "show": the move that is played first. There is no run, no wave and no dance.`;
