// The door to houses, things and places: twenty things in the toy and the low poly look and six places, all finished files, in any colours and any height.
import { kitBytes, kitText } from "./kit.js";
import { withPalette } from "./palette.js";
import { finished, retint } from "./retint.js";
import { floatingIn, offGround, sizeOf, worldOf } from "./solid-facts.js";

export const THINGS = ["chair", "table", "bed", "lamp", "shelf", "door", "fence", "well", "cottage", "shop", "tree", "pine", "palm", "bush", "rock", "tent", "campfire", "boat", "snowman", "mushroom"];
export const PLACES = { farm: "farm", beach: "samples/beach", camp: "samples/camp", "mushroom-glade": "samples/mushroom-glade", "night-market": "samples/night-market", "snow-village": "samples/snow-village" };
export const LOOKS = ["toy", "low"];
const FIELDS = ["kind", "of", "look", "colours", "tall", "name"], HEX = /^#[0-9a-f]{6}$/i, HERO = 1.8;
const map = (v) => v && typeof v === "object" && !Array.isArray(v), tidy = (v) => Number(v.toFixed(2)), low = (v) => String(v).toLowerCase();
const inKit = /\/site\/create\//.test(new URL(import.meta.url).pathname), readyFile = (file) => kitBytes(`${inKit ? "site/" : ""}things/${file}`);

export async function make(recipe) {
  const { kind, of, look = recipe?.kind === "place" ? "low" : "toy", colours = {}, tall, name } = recipe ?? {}, place = kind === "place", odd = Object.keys(recipe ?? {}).filter((k) => !FIELDS.includes(k)).map((k) => `"${k}" is no field here`);
  if (!["house", "place"].includes(kind)) return { problem: 'this begins with "kind": "house" (one house or thing) or "kind": "place"' };
  const names = place ? Object.keys(PLACES) : THINGS, looks = place ? ["low"] : LOOKS;
  if (!names.includes(of)) return { problem: `"of" is one of ${names.join(", ")}` };
  if (!looks.includes(look)) return { problem: `"look" is ${place ? "low for a place" : `one of ${LOOKS.join(", ")}`}` };
  if (tall !== undefined && !(tall >= 0.1 && tall <= 40)) return { problem: '"tall" is the height in metres, from 0.1 to 40' };
  if (!map(colours) || Object.values(colours).some((c) => !HEX.test(c))) return { problem: '"colours" holds names and colours like "#3f6fa8"' };
  const own = JSON.parse(await kitText(`things/${place ? PLACES[of] : of}.${place ? "place" : "thing"}.json`)), has = own.colours ?? {}, wanted = {};
  for (const [n, c] of Object.entries(colours)) { if (Object.hasOwn(has, n)) wanted[n] = c.toLowerCase(); else odd.push(place ? "the colours of a place belong into its recipe" : `${of} has no colour "${n}", only ${Object.keys(has).join(", ")}`); }
  const painted = { ...has, ...wanted };
  let glb = await readyFile(place ? `place-${of}-low.glb` : `${of}-${look}.glb`);
  if (Object.keys(wanted).length) glb = retint(glb, look, has, wanted);
  const first = sizeOf(worldOf(glb)), scale = tall ? tall / first.height : 1; glb = finished(glb, scale);
  const saved = await withPalette(glb), list = worldOf(glb), size = sizeOf(list), stand = place ? offGround(glb, 0.12 * scale) : null, called = low(name || of).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || kind;
  const inIt = place ? [...new Set([...(own.things ?? []), ...(own.scatter ?? [])].map((t) => (typeof t.thing === "string" ? t.thing : t.thing?.name ?? "thing")))] : null;
  const facts = { of, look, width: tidy(size.width), depth: tidy(size.depth), height: tidy(size.height), triangles: size.triangles, megabytes: tidy(saved.length / 1e6), "stands on the floor": place ? stand.off === 0 : Math.abs(size.low[1]) < 0.02 * scale,
    "floating pieces": place ? stand.off : floatingIn(list, scale), "words not understood": odd.length, ...(place ? { things: stand.things, kinds: inIt } : { "new colours": Object.keys(wanted).length, ...Object.fromEntries(Object.entries(painted).map(([n, c]) => [`${n} colour`, c])) }) };
  // A model file carries no light: an evening or night of the recipe is never counted as made.
  const light = place && (own.mood ?? "day") !== "day" ? [`the model is lit as by day; the light of "${own.mood}" is not in it`] : [];
  const words = place ? [...inIt, ...(own.water ? ["water", "pond"] : []), ...(own.path ? ["path"] : [])] : [...own.parts.filter((p) => !p.cut).map((p) => p.name), ...Object.keys(has)];
  return {
    facts, size: `${facts.width} x ${facts.depth} x ${facts.height} m${place ? `, ${facts.things} things` : ""}`, triangles: size.triangles, warnings: [...odd, ...light], show: { kind: "model", glb }, files: { GLB: [`${called}.glb`, saved], Godot: [`${called}-godot.zip`, async () => (await import("./model-pack.js")).modelZip({ name: called, glb: saved, size, floor: !place })] },
    // "has roof" is true when a part, a colour or, in a place, a thing is named so.
    find: (fact) => (fact.startsWith("has ") ? words.some((w) => low(w ?? "").includes(low(fact.slice(4)).replace(/s$/, ""))) : Object.hasOwn(facts, fact) ? facts[fact] : undefined),
  };
}
export async function guide() {
  const standing = async (n) => { const p = JSON.parse(await kitText(`things/${PLACES[n]}.place.json`)); return `- ${n}: ${[...new Set([...p.things, ...(p.scatter ?? [])].map((t) => t.thing?.name ?? t.thing))].join(", ")}${p.path ? ", a path" : ""}${p.water ? ", a pond" : ""}`; };
  const [places, colours] = await Promise.all([Promise.all(Object.keys(PLACES).map(standing)), Promise.all(THINGS.map(async (n) => `- ${n}: ${Object.keys(JSON.parse(await kitText(`things/${n}.thing.json`)).colours).join(", ")}`))]);
  return `You choose a ready house, a piece of furniture, a plant or another thing, or a whole place. Reply with JSON only.

{"kind": "house", "of": "cottage", "look": "toy", "colours": {"roof": "#3f6fa8"}, "tall": 5}
- of: one of the twenty ready things, here with the names of their colours:
${colours.join("\n")}
- look: toy or low. Say toy when nothing was said. Toy is round and stout and most things have a small smiling face; low has flat planes and no face.
- colours: only what I spoke of. tall: the height in metres; leave it out when I said nothing (a hero is 1.8).
A place: {"kind": "place", "of": "farm", "look": "low"}; of is one of these, here with what stands there:
${places.join("\n")}

Choose a ready one only when it has what I asked for: nothing can be put on it or taken off, only colours and height change. When I want another thing, another look or another place, answer {"cannot": "..."} with one plain sentence: what is not here, and the closest thing that is. The page Houses and things shows ten of them (bed, chair, cottage, door, fence, lamp, shelf, shop, table, well) ready in ten more looks, such as clay, felt and paper.`;
}
export const factWords = 'of, look, width, depth, height (metres), triangles, megabytes, "has roof" (true when a part, a colour or a thing of the place is named so; write such a line for every thing in the wish), "roof colour" (#rrggbb, with the colour names of that thing); in a place: things (how many stand there), kinds (a name in the list)';
