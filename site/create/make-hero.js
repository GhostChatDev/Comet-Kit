// The door to the heroes of Make: blocks, voxels, clay and the other looks, with all 25 moves. What is measured is the finished GLB.
import { heard as read, heroGuide, readHeroAnswer } from "../ai-guides.js";
import { ALL_KINDS } from "../block-kinds.js";
import { castLibrary, heroOf } from "../cast.js";
import { THINGS } from "../hero-words.js";
import { dress } from "../looks.js";
import { ALL_MOVES } from "../moves-more.js";
import { MORE_MOVES } from "../moves-borrowed.js";
import { PLACES, swapPart } from "../part-swap.js";
import { kit } from "./kit.js";
import { factsOf } from "./moving-facts.js";
import { tuned } from "./tuned.js";
import { WORN, wornBy, wornWord } from "./wears.js";

const MOVES = [...ALL_MOVES, ...MORE_MOVES], LABEL = { ...Object.fromEntries(MOVES.map((m) => [m.id, m.label])), idle: "Stand" }, isMap = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const BORROWED = new Set(MORE_MOVES.map((m) => m.id)), FIELDS = ["kind", "name", "words", "look", "colours", "swap", "height", "show", "pace"], TALL = [0.3, 4], PACE = [0.3, 3], USUAL = 1.6;
const library = castLibrary();

/** The clay is kneaded beside the page, so a phone can still be touched; in Node it is made right here. */
async function clay(hero, height) {
  if (typeof Worker === "undefined" || typeof document === "undefined") return (await (await import("../clay-make.mjs")).clayHero(hero, { height, more: true })).glb;
  const worker = new Worker(new URL("../clay-worker.js", import.meta.url), { type: "module" });
  try { return await new Promise((good, bad) => { worker.onmessage = ({ data }) => (data.problem ? bad(new Error(data.problem)) : good(data.glb)); worker.onerror = () => bad(new Error("The clay could not be kneaded here.")); worker.postMessage({ id: 1, kind: "file", recipe: hero, height }); }); } finally { worker.terminate(); }
}
async function solid(hero, look, height) {
  const [{ loadManifold }, { buildParts }, { buildLook }, { gameClips, meshesOf, cellsAcross }, { rigFor }, { heldUp }, { glbOf }] = await Promise.all([kit("cad/shapes.mjs"), kit("cad/build.mjs"), import("../look-build.js"), import("../hero-model.mjs"), import("../hero-sheet.js"), import("../held-up.mjs"), import("../model-glb.mjs")]);
  const drawn = dress(hero, look), meshes = meshesOf(buildLook(await loadManifold(), drawn, buildParts), drawn.palette), rig = rigFor(drawn);
  return glbOf(hero.name, meshes, rig, { clips: gameClips(rig, MORE_MOVES).map((clip) => heldUp(rig, meshes, clip, { least: BORROWED.has(clip.id) })), paints: drawn.palette, cell: height / cellsAcross(meshes)[1] }).glb;
}
const number = (v, [low, high]) => typeof v === "number" && v >= low && v <= high;

export async function make(recipe) {
  const got = readHeroAnswer(recipe);
  if (got.problem) return got;
  const { swap = {}, pace = {}, height = USUAL, show = "idle" } = recipe, heard = read(got.words), lost = [...new Set([...heard.unknown, ...(heard.left ?? []), ...(heard.missing ?? [])])], warnings = [...lost.map((w) => `"${w}" is not on this hero`), ...got.warnings, ...Object.keys(recipe).filter((k) => !FIELDS.includes(k)).map((k) => `"${k}" is no field of a hero`)];
  if (!number(height, TALL)) return { problem: `"height" is a number of metres from ${TALL.join(" to ")}` };
  if (!Object.hasOwn(LABEL, show)) return { problem: `there is no move "${String(show).slice(0, 30)}" to show; there are ${Object.keys(LABEL).join(", ")}` };
  if (!isMap(swap) || !isMap(pace)) return { problem: '"swap" and "pace" are objects, like {"headwear": "wizard"} and {"walk": 0.6}' };
  for (const [move, k] of Object.entries(pace)) if (!Object.hasOwn(LABEL, move) || !number(k, PACE)) return { problem: `"pace" says how many times as fast a move goes, from ${PACE.join(" to ")}, like {"walk": 0.6}; "${move.slice(0, 30)}" does not fit` };
  let { hero } = got;
  for (const [place, choice] of Object.entries(swap)) {
    if (!PLACES.includes(place) || !library[place].some((c) => c.id === choice)) return { problem: PLACES.includes(place) ? `there is no "${String(choice).slice(0, 30)}" for ${place}; there are ${library[place].map((c) => c.id).join(", ")}` : `there is no place "${place.slice(0, 30)}"; there are ${PLACES.join(", ")}` };
    hero = swapPart(hero, place, choice, { library });
  }
  // A colour counts for what is on the hero after the swap.
  if (Object.keys(swap).length && isMap(recipe.colours)) { const { paintThing } = await import("../hero-words.js"); for (const [thing, hex] of Object.entries(recipe.colours)) if (Object.hasOwn(THINGS, thing) && /^#[0-9a-f]{6}$/i.test(hex)) paintThing(hero, THINGS[thing][0], THINGS[thing][1].split(" "), hex.toLowerCase()); }
  const look = got.look ?? "blocks", glb = tuned(look === "clay" ? await clay(hero, height) : await solid(hero, look, height), { pace }), { facts: seen, file, lowest } = factsOf(glb), name = String(recipe.name || got.words).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-|-$/g, "") || "hero";
  const facts = { ...seen, look, "plays first": show, "words not understood": warnings.length, bones: file.json.skins?.[0].joints.length ?? file.json.nodes.filter((n) => / joint$/.test(n.name)).length }, hex = (c) => (/^#/.test(c) ? c : hero.palette[c]), worn = wornBy(hero), plain = ["eyes", "hair", "boots", "trousers"];
  // Worn and held things by what they are on this hero, the body's own things by the part that has the word.
  for (const thing of WORN) { const it = worn[thing]; facts[`has ${thing}`] = Boolean(it); if (it) { facts[`${thing} colour`] = hex(it.part.colour); facts[`${thing} of`] = it.of; } }
  facts["has hat"] ||= Boolean(worn.helmet || worn.hood || worn.cap || worn.crown); facts["hat of"] ??= (worn.helmet ?? worn.hood ?? worn.cap ?? worn.crown)?.of;
  for (const thing of plain) { const part = hero.parts.find((p) => THINGS[thing][1].split(" ").includes(p.name)); facts[`has ${thing}`] = Boolean(part); if (part) facts[`${thing} colour`] = hex(part.colour); }
  facts["wears and holds"] = Object.keys(worn).filter((w) => WORN.includes(w));
  const triangles = file.json.meshes.flatMap((m) => m.primitives).reduce((n, p) => n + file.json.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0);
  if (facts["deepest under the floor"] > 5) warnings.push(`in the move ${lowest} something dips ${facts["deepest under the floor"]} cm under the floor; the recipe can not change that`);
  return { facts, size: `${facts.height} m tall, ${facts["how many moves"]} moves`, triangles, warnings, show: { kind: "moving", glb, first: show, moves: seen.moves.map((id) => [id, LABEL[id]]) },
    files: { GLB: [`${name}.glb`, glb], Godot: [`${name}-godot.zip`, () => godotOf(glb, facts)] }, find: (fact) => { const word = wornWord(fact.replace(/^has /, "")); return Object.hasOwn(facts, fact) ? facts[fact] : word ? facts[`has ${word}`] : undefined; } };
}
/** The model in a small Godot project where it walks about. */
export async function godotOf(glb, facts) {
  const [{ godotScene }, { zipBytes }] = await Promise.all([import("../hero-save.js"), import("../zip.js")]), walk = facts["speed of walk"] ?? 1;
  return zipBytes(godotScene({ glb, speed: { walk, run: facts["speed of run"] ?? walk * 1.8 } }));
}
const MORE = () => `
Further fields, all may be left out:
- height: metres, ${TALL.join(" to ")} (${USUAL} when left out).
- swap: ready parts for a place: ${PLACES.map((p) => `${p}: ${library[p].map((c) => c.id).join(", ")}`).join("; ")}.
- What each hero wears and holds: ${ALL_KINDS.map((id) => `${id}: ${Object.keys(wornBy(heroOf(id) ?? { parts: [] })).filter((w) => WORN.includes(w)).join(", ") || "nothing"}`).join("; ")}.
- A colour or a "no" only works on a thing this hero has. Who lacks a thing gets it by swap: {"held": "knight"} gives the sword and shield of the knight.
- show: the move that is played first, one of ${Object.keys(LABEL).join(", ")}. All of them are always in the file.
- pace: how many times as fast a move goes, ${PACE.join(" to ")}, like {"walk": 0.6} for a slow walk.`;
export const guide = () => heroGuide("").replace(" Leave it out to keep the look.", " blocks when left out.").replace('"colours": {"cape": "#aa3322"}}', '"colours": {"cape": "#aa3322"}, "height": 1.7, "show": "wave"}') + MORE();
export const factWords = `height (metres), look, "plays first" (a move), moves, "how many moves", "seconds of walk" and of every other move, "speed of walk" (metres a second), "wears and holds" (a list; want one word of it), "has cape", "cape colour" (#rrggbb) and "cape of" (the hero it comes from, like pirate), the same three for ${WORN.filter((t) => t !== "cape").join(", ")}; "eyes colour", "hair colour", "boots colour", "trousers colour"`;
