// What an AI may design in the other studios, and how its answer is read: new colours for a pixel person (Sprite Studio), a
// painted person (Painted people) and a hero (Make). Each answer is held to the words that studio really has.
import { understand, spoken, paintThing, THINGS, HUES } from "./hero-words.js";
import { ALL_KINDS } from "./block-kinds.js";

const HEX = /^#[0-9a-f]{6}$/i, isMap = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v), short = (v) => String(v).slice(0, 30);

// ---- Sprite Studio ----
/** who: the person on the stage; parts: a Map of name -> { colour name: what it is now }. */
/** wears: if there, { name: "hood (...), apron (...)" }, what each one has on (site/create/cast-wears.js). */
export function spriteGuide(who, parts, wears) {
  const people = [...parts].map(([name, colours]) => `- ${name}: ${Object.entries(colours).map(([n, c]) => `${n} ${c}`).join(", ")}`).join("\n");
  return `You choose a pixel art person for a game and give them new colours. A sprite look is JSON. Reply with one JSON object only, no other words.

{"kind": "sprite", "who": "${who}", "colours": {"colour name": "#rrggbb"}}
These are the people, with their own colour names and what they are now:
${people}

- who: the one that fits my wish best. On my screen now: ${who}.
- colours: only names of that person${wears ? " or things they wear" : ""}. Leave out what should stay.
- Keep skin a colour of skin unless I ask for something else. Clothes that lie on each other differ in lightness. One bright colour is enough.${wears ? `
What each one wears and holds; where a thing needs a colour name, it stands behind it in brackets:
${Object.entries(wears).filter(([name]) => parts.has(name)).map(([name, has]) => `- ${name}: ${has}`).join("\n")}
In "colours" use the thing itself: "apron", "hood", "boots", "shirt", "hair"; it gets its colour wherever it is and nothing else does. A shirt, jacket or coat has its sleeves with it; name the sleeves only when they are to differ. A colour name ("leather") paints everything that has it, and "leather.feet" only that on the feet; a place is head, body, arms, legs, feet, held, cape, skirt or belt.` : ""}`;
}
/** What a person does have at the place that was asked for, or of the colour that was asked for: "navy.legs, dark.feet". */
function there(names, n) {
  const [colour, place] = String(n).split("."), here = names.filter((m) => place && m.endsWith(`.${place}`)), same = names.filter((m) => m.startsWith(`${colour}.`));
  return here.length ? `; "${short(place)}" has ${here.join(", ")}` : same.length ? `; there is ${same.join(", ")}` : "";
}
/** { who, colours, warnings } or { problem }. known(who) gives that person's colour names, or null when it is not there. */
export function readSprite(recipe, known) {
  if (!isMap(recipe) || recipe.kind !== "sprite") return { problem: 'This is not a sprite look: it should begin with "kind": "sprite".' };
  const names = typeof recipe.who === "string" ? known(recipe.who) : null, warnings = [], colours = {};
  if (!names) return { problem: `There is no "${short(recipe.who)}" here.` };
  for (const [n, c] of Object.entries(isMap(recipe.colours) ? recipe.colours : {})) {
    if (!names.includes(n)) warnings.push(`${recipe.who} has no "${short(n)}"${there(names, n)}`); else if (!HEX.test(c)) warnings.push(`${n}: "${short(c)}" is not a colour like #aa3322`); else colours[n] = c.toLowerCase();
  }
  return { who: recipe.who, colours, warnings };
}

// ---- Painted people ----
/** words: the WORDS table of painted/people/recipe.js; now: the recipe as text. */
export function paintedGuide(words, now) {
  const line = ([w, [colour, usual, styles = [], beside = []]]) => `- ${w}: ${[colour ? "a colour #rrggbb" : "", [usual, ...styles].filter(Boolean).length ? `one of ${[usual, ...styles].filter(Boolean).join(", ")}` : "", beside.length ? `and if you like ${beside.join(", ")}` : "", !colour && !["build", "mood"].includes(w) ? "and a colour #rrggbb" : ""].filter(Boolean).join("; ")}`;
  return `You design people painted like in a picture book. A painted person is JSON. Reply with one JSON object only, no other words.

{"kind": "painted", "who": "a few words", "age": 30, "skin": ["#e8b18a"], "hair": ["#6b4326", "messy"], ...}
who is a name, age a number from 4 to 95. Every other word holds a list of a colour and styles:
${Object.entries(words).map(line).join("\n")}
Leave out what the person does not wear. Use only these words. Two calm colours and one bright one look best.

My person now: ${now.split("\n").filter((l) => !l.startsWith("paint:")).join(" | ")}
If I ask for a change, keep everything else of my person as it is.`;
}
/** The recipe as text for readRecipe() of painted/people, which says itself what it does not know. Or { problem }. */
export function readPainted(recipe) {
  if (!isMap(recipe) || recipe.kind !== "painted") return { problem: 'This is not a painted person: it should begin with "kind": "painted".' };
  const flat = (v) => (Array.isArray(v) ? v : [v]).map((x) => String(x).replace(/[\n,]/g, " ").trim()).filter(Boolean).join(", ").slice(0, 200);
  return { text: Object.entries(recipe).filter(([k, v]) => k !== "kind" && v !== null && v !== false && !/[\n:]/.test(k)).slice(0, 40).map(([k, v]) => `${k.slice(0, 20)}: ${v === true ? "" : flat(v)}`).join("\n") };
}

// ---- Make ----
export const LOOKS = ["blocks", "voxels", "classic", "clay", "pixel", "round", "lowpoly", "smooth", "anime", "bricks"];
export function heroGuide(words) {
  return `You design a hero for a game. A hero is JSON. Reply with one JSON object only, no other words.

{"kind": "hero", "words": "knight with a pirate hat, no cape", "look": "blocks", "colours": {"cape": "#aa3322"}}
- words: short plain English. Begin with one of these: ${[...new Set(ALL_KINDS.flat().filter((k) => typeof k === "string"))].join(", ")}. Then, if you like, a thing of another one ("with a pirate hat", "robot arms") and what is left out ("no cape").
- things: ${Object.keys(THINGS).join(", ")}. Words may also have the colours ${Object.keys(HUES).join(", ")}.
- look: one of ${LOOKS.join(", ")}. Leave it out to keep the look.
- colours: a #rrggbb for any of those things the hero has.
Use only these words. Two calm colours and one bright one look best. No characters from films, games or books.${words ? `\n\nMy hero now: ${words}` : ""}`;
}
/** The guide names every kind of the cast; two of them the word reader knows by another name. */
export function heard(words) {
  const said = words.slice(0, 400).replace(/\bvikings?\b/gi, "norseman"), got = understand(said);
  return got.hero || !/\bhero\b/i.test(said) ? got : understand(said.replace(/\bhero\b/i, "small hero"));
}
/** { hero, words, look, text } or { problem }. */
export function readHeroAnswer(recipe) {
  if (!isMap(recipe) || recipe.kind !== "hero" || typeof recipe.words !== "string") return { problem: 'This is not a hero: it should be like {"kind": "hero", "words": "red ninja"}.' };
  const got = heard(recipe.words);
  if (!got.hero) return { problem: spoken(got) };
  const hero = structuredClone(got.hero), warnings = [];
  for (const [thing, hex] of Object.entries(isMap(recipe.colours) ? recipe.colours : {})) {
    if (!Object.hasOwn(THINGS, thing)) warnings.push(`"${short(thing)}" can not be coloured`);
    else if (!HEX.test(hex)) warnings.push(`${thing}: "${short(hex)}" is not a colour like #aa3322`);
    else if (!paintThing(hero, THINGS[thing][0], THINGS[thing][1].split(" "), hex.toLowerCase())) warnings.push(`this hero has no ${thing}`);
  }
  const look = LOOKS.includes(recipe.look) ? recipe.look : null;
  if (recipe.look !== undefined && !look) warnings.push(`there is no look "${short(recipe.look)}"`);
  return { hero, words: recipe.words.trim().slice(0, 400), look, warnings, text: spoken(got) };
}
