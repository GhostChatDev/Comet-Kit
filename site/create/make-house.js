// The door to houses, things and places (things/). Twenty things in the toy and the low poly look and six places are ready and open everywhere, in any colours;
// everything else is built by Blender: on a computer that has it, it runs, and a browser gives the person the sentence for it. Nothing is made up.
import { kitBytes, kitText } from "./kit.js";
import { withPalette } from "./palette.js";
import { finished, retint } from "./retint.js";
import { floatingIn, offGround, sizeOf, worldOf } from "./solid-facts.js";

export const THINGS = ["chair", "table", "bed", "lamp", "shelf", "door", "fence", "well", "cottage", "shop", "tree", "pine", "palm", "bush", "rock", "tent", "campfire", "boat", "snowman", "mushroom"];
export const PLACES = { farm: "farm", beach: "samples/beach", camp: "samples/camp", "mushroom-glade": "samples/mushroom-glade", "night-market": "samples/night-market", "snow-village": "samples/snow-village" };
export const LOOKS = ["toy", "low", "smooth", "blocks", "clay", "candy", "felt", "anime", "paint", "crayon", "paper"], READY = ["toy", "low"];
const FIELDS = ["kind", "of", "look", "colours", "tall", "name"], HEX = /^#[0-9a-f]{6}$/i, HERO = 1.8, inNode = typeof document === "undefined" && typeof process !== "undefined";
const map = (v) => v && typeof v === "object" && !Array.isArray(v), tidy = (v) => Number(v.toFixed(2)), low = (v) => String(v).toLowerCase();
const inKit = /\/site\/create\//.test(new URL(import.meta.url).pathname), readyFile = (file) => kitBytes(`${inKit ? "site/" : ""}things/${file}`);

export async function make(recipe) {
  const { kind, of, look = recipe?.kind === "place" ? "low" : "toy", colours = {}, tall, name } = recipe ?? {}, place = kind === "place", odd = Object.keys(recipe ?? {}).filter((k) => !FIELDS.includes(k)).map((k) => `"${k}" is no field here`);
  if (!["house", "place"].includes(kind)) return { problem: 'this begins with "kind": "house" (one house or thing) or "kind": "place"' };
  const names = place ? Object.keys(PLACES) : THINGS, known = typeof of === "string" && names.includes(of);
  if (!known && !(map(of) && (place ? map(of.ground) : Array.isArray(of.parts)))) return { problem: `"of" is one of ${names.join(", ")}, or a whole recipe of your own` };
  if (!LOOKS.includes(look)) return { problem: `"look" is one of ${LOOKS.join(", ")}` };
  if (tall !== undefined && !(tall >= 0.1 && tall <= 40)) return { problem: '"tall" is the height in metres, from 0.1 to 40' };
  if (!map(colours) || Object.values(colours).some((c) => !HEX.test(c))) return { problem: '"colours" holds names and colours like "#3f6fa8"' };
  const own = known ? JSON.parse(await kitText(`things/${place ? PLACES[of] : of}.${place ? "place" : "thing"}.json`)) : structuredClone(of), has = own.colours ?? {}, wanted = {};
  for (const [n, c] of Object.entries(colours)) { if (Object.hasOwn(has, n)) wanted[n] = c.toLowerCase(); else odd.push(place ? "the colours of a place belong into its recipe" : `${own.name ?? of} has no colour "${n}", only ${Object.keys(has).join(", ")}`); }
  const painted = place ? own : { ...own, colours: { ...has, ...wanted } }, ready = known && (place ? look === "low" : READY.includes(look));
  let glb;
  if (ready) { glb = await readyFile(place ? `place-${of}-low.glb` : `${of}-${look}.glb`); if (Object.keys(wanted).length) glb = retint(glb, look, has, wanted); }
  else {
    const built = inNode ? await (await import("./blender-run.js")).runBlender(place ? "place" : "thing", painted, look) : null;
    if (built?.problem) return { problem: built.problem };
    if (!built) return away(place, of, known, wanted, painted, look);
    glb = built.glb;
  }
  const first = sizeOf(worldOf(glb)), scale = tall ? tall / first.height : 1; glb = finished(glb, scale);
  const saved = await withPalette(glb), list = worldOf(glb), size = sizeOf(list), stand = place ? offGround(glb, 0.12 * scale) : null, called = low(name || (known ? of : own.name) || kind).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || kind;
  const inIt = place ? [...new Set([...(own.things ?? []), ...(own.scatter ?? [])].map((t) => (typeof t.thing === "string" ? t.thing : t.thing?.name ?? "thing")))] : null;
  const facts = { of: known ? of : own.name ?? kind, look, width: tidy(size.width), depth: tidy(size.depth), height: tidy(size.height), triangles: size.triangles, megabytes: tidy(saved.length / 1e6), "stands on the floor": place ? stand.off === 0 : Math.abs(size.low[1]) < 0.02 * scale,
    "floating pieces": place ? stand.off : floatingIn(list, scale), "words not understood": odd.length, ...(place ? { things: stand.things, kinds: inIt } : { "new colours": Object.keys(wanted).length, ...Object.fromEntries(Object.entries(painted.colours).map(([n, c]) => [`${n} colour`, c])) }) };
  // A model file carries no light: an evening or night of the recipe is never counted as made.
  const light = place && (own.mood ?? "day") !== "day" ? [`the model is lit as by day; the light of "${own.mood}" is only in the picture that Blender draws`] : [];
  const words = place ? [...inIt, ...(own.water ? ["water", "pond"] : []), ...(own.path ? ["path"] : [])] : [...own.parts.filter((p) => !p.cut).map((p) => p.name), ...Object.keys(has)];
  return {
    facts, size: `${facts.width} x ${facts.depth} x ${facts.height} m${place ? `, ${facts.things} things` : ""}`, triangles: size.triangles, warnings: [...odd, ...light], show: { kind: "model", glb }, files: { GLB: [`${called}.glb`, saved], Godot: [`${called}-godot.zip`, async () => (await import("./model-pack.js")).modelZip({ name: called, glb: saved, size, floor: !place })] },
    // "has roof" is true when a part, a colour or, in a place, a thing is named so.
    find: (fact) => (fact.startsWith("has ") ? words.some((w) => low(w ?? "").includes(low(fact.slice(4)).replace(/s$/, ""))) : Object.hasOwn(facts, fact) ? facts[fact] : undefined),
  };
}
/** No Blender here: what the person is told. */
function away(place, of, plain, wanted, recipe, look) {
  const script = place ? "things/place.py" : "things/make.py", file = place ? "my.place.json" : "my.thing.json", ready = place ? (PLACES[of] ? `things/${PLACES[of]}.place.json` : file) : of;
  const run = `python3 ${script} ${plain ? ready : file} --look ${look}${place ? "" : `${plain ? Object.entries(wanted).map(([n, c]) => ` --colour "${n}=${c}"`).join("") : ""} --picture --sides`}`;
  return { problem: `${plain ? `The ${of} in the look "${look}"` : "This one"} needs Blender, and ${inNode ? "there is none on this computer" : "a browser has none"}, so nothing was made. ${place ? `Ready here in the low look: ${Object.keys(PLACES).join(", ")}.` : "Ready here in toy and low poly, in any colours: the twenty things of the list."} Paste this sentence into the AI app on your computer:`,
    sentence: `In my Comet Kit folder ${plain ? "" : `save this as ${file}: ${JSON.stringify(recipe)} Then `}run this: ${run} (it needs Blender; things/GUIDE.md says how), mend what the tool says is wrong, and show me the picture.`, page: "things.html" };
}

export async function guide() {
  const standing = async (n) => { const p = JSON.parse(await kitText(`things/${PLACES[n]}.place.json`)); return `- ${n}: ${[...new Set([...p.things, ...(p.scatter ?? [])].map((t) => t.thing?.name ?? t.thing))].join(", ")}${p.path ? ", a path" : ""}${p.water ? ", a pond" : ""}`; };
  const [thing, place, places, colours] = await Promise.all([kitText("things/GUIDE.md"), kitText("things/PLACES.md"), Promise.all(Object.keys(PLACES).map(standing)), Promise.all(THINGS.map(async (n) => `- ${n}: ${Object.keys(JSON.parse(await kitText(`things/${n}.thing.json`)).colours).join(", ")}`))]);
  const from = (text, a, b) => text.slice(text.indexOf(a), b ? text.indexOf(b) : undefined).trim();
  return `You choose or design a house, a piece of furniture, a plant or another thing, or a whole place. Reply with JSON only.

A ready one: {"kind": "house", "of": "cottage", "look": "toy", "colours": {"roof": "#3f6fa8"}, "tall": 5}
- of: one of the twenty ready things, here with the names of their colours:
${colours.join("\n")}
- look: ${LOOKS.join(", ")}. Say toy for a thing and low for a place when nothing was said. Pixel art is not here, it has its own tool.
- The toy look is round and stout and most things have a small smiling face; low has flat planes and no face.
- colours: only what I spoke of. tall: the height in metres; leave it out when I said nothing (a hero is 1.8).
Your own: "of" holds a whole recipe (below) instead of a name.
A place: {"kind": "place", "of": "farm", "look": "low"}; of is one of these, here with what stands there, or a whole place recipe (below):
${places.join("\n")}

Ready things in toy and low and ready places in low open at once everywhere. Everything else is built by Blender on the person's computer: the page itself says so and hands over your recipe, so write exactly what I want and never change the wish because of that. A ready one only when it has what I asked for: nothing can be put on it or taken off, only colours and height change.

${from(thing, "## Writing a good one", "## Limits")}

Places. ${from(place, "x: to the right", "## Limits")}`;
}
export const factWords = 'of, look, width, depth, height (metres), triangles, megabytes, "has roof" (true when a part, a colour or a thing of the place is named so; write such a line for every thing in the wish), "roof colour" (#rrggbb, with the colour names of that thing); in a place: things (how many stand there), kinds (a name in the list)';
