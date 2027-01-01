// The door to the detailed people (site/people.html): choices and sliders become a dressed person with soft skin, and the finished GLB is measured.
import { skinThroughCloth } from "../person-bare.js";
import { personGlb } from "../person-glb.js";
import { CHOICES, cleanPerson, DEFAULT, MOODS, readKit, SLIDERS } from "../person-kit.js";
import { godotOf } from "./make-hero.js";
import { factsOf } from "./moving-facts.js";
import { tuned } from "./tuned.js";

const TALL = [1.4, 2.1], ROOT = new URL("../", import.meta.url), SIDE = SLIDERS.map((s) => s.id), isMap = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const LABEL = { idle: "Stand", walk: "Walk", strike: "Strike" };
async function bytesOf(file) {
  const url = new URL(file, ROOT);
  if (url.protocol === "file:") return new Uint8Array(await (await import("node:fs/promises")).readFile(url));
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${file} did not load (${answer.status})`);
  return new Uint8Array(await answer.arrayBuffer());
}
let kit = null;
const theKit = () => (kit ??= bytesOf("assets/people/kit.glb").then((b) => readKit(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), (err) => { kit = null; throw err; }));

/** cleanPerson() falls back without a word; here every word that was lost is named. */
function lostWords(recipe) {
  const out = [], short = (v) => JSON.stringify(v)?.slice(0, 30);
  for (const [k, v] of Object.entries(recipe)) {
    if (["kind", "name", "tall"].includes(k)) continue;
    if (k === "sliders") { for (const [id, much] of Object.entries(isMap(v) ? v : {})) if (!SIDE.includes(id)) out.push(`there is no slider "${id.slice(0, 30)}"`); else if (!(typeof much === "number" && Math.abs(much) <= 1)) out.push(`the slider ${id} goes from -1 to 1, not ${short(much)}`); continue; }
    const list = k === "mood" ? MOODS : CHOICES[k];
    if (!list) out.push(`"${k.slice(0, 30)}" is no word for these people`); else if (!list.includes(v)) out.push(`${k} can not be ${short(v)}, only ${list.join(", ")}`);
  }
  return out;
}

export async function make(recipe) {
  if (!isMap(recipe) || recipe.kind !== "people") return { problem: 'this is not a detailed person: it should begin with "kind": "people"' };
  const { tall, name: called = "Person" } = recipe;
  if (tall !== undefined && !(typeof tall === "number" && tall >= TALL[0] && tall <= TALL[1])) return { problem: `"tall" is a number of metres from ${TALL.join(" to ")}` };
  const warnings = lostWords(recipe), person = cleanPerson(recipe), name = String(called).slice(0, 40) || "Person", made = await personGlb(await theKit(), person, bytesOf, { name });
  let glb = made.glb, seen = factsOf(glb);
  if (tall) { glb = tuned(glb, { size: tall / seen.exact }); seen = factsOf(glb); }
  const facts = { ...seen.facts, "skin through cloth": skinThroughCloth(made.built), "words not understood": warnings.length, skin: person.skin, eyes: person.eyes, hair: person.hair, "hair colour": person.hairColour, outfit: person.outfit, mood: person.mood, body: "woman", ...Object.fromEntries(SIDE.filter((id) => id !== "height").map((id) => [id === "eyes" ? "eyes size" : id, person.sliders[id]])) }, file = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "person";
  return { facts, size: `${facts.height} m tall`, triangles: made.triangles, warnings, show: { kind: "moving", glb, face: true, first: "idle", moves: seen.facts.moves.map((id) => [id, LABEL[id] ?? id]) },
    files: { GLB: [`${file}.glb`, glb], Godot: [`${file}-godot.zip`, () => godotOf(glb, facts)] }, find: (fact) => (Object.hasOwn(facts, fact) ? facts[fact] : undefined) };
}
const EXAMPLE = { kind: "people", name: "Mara", tall: 1.74, skin: "tan", eyes: "green", hair: "bob", hairColour: "silver", outfit: "ranger", mood: "calm", sliders: { muscle: 0.6, shoulders: 0.3, jaw: 0.2 } };
export const guide = () => `You choose a detailed person for a game: soft skin, real cloth, a fine face. A person is JSON. Reply with one JSON object only, no other words.

Fields, all but kind may be left out:
- kind: always "people". name: who it is, at most 40 letters.
- tall: metres, ${TALL.join(" to ")}.
${Object.entries(CHOICES).map(([k, list]) => `- ${k}: ${list.join(", ")}. Left out it is ${DEFAULT[k]}.`).join("\n")}
- mood: ${MOODS.join(", ")}.
- sliders: numbers from -1 to 1, 0 is the middle: ${SLIDERS.map((s) => `${s.id} (-1 ${s.low.toLowerCase()}, 1 ${s.high.toLowerCase()})`).join(", ")}.

Rules:
- Every body is a woman's, no slider makes a man of her. Asked for a man, say that you can not make him here and that the low poly person can be a man.
- There is nothing else: no hat, no beard, no old face, no child, no other clothes, nothing in the hands. ranger is a jacket over a shirt with a scarf, jeans and boots; courier is a hoodie with a scarf, jeans and boots. tail is long hair tied at the back, bob ends at the chin, crop is short.
- If one of those missing things is what the person is about, say that you can not make it; the low poly person has hats, beards, children, tools and many clothes.
- These are our own people: never the likeness of a real person or a character of somebody else.

Example: ${JSON.stringify(EXAMPLE)}`;
export const factWords = `height (metres, with the hair), skin, eyes, hair, "hair colour", outfit, mood, body (always woman; each other one a word of the recipe), ${SIDE.filter((id) => !["height", "eyes"].includes(id)).join(", ")}, "eyes size" (the sliders, -1 to 1), moves`;
