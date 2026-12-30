// What the Studio can make from plain words with no AI: the closest ready thing, sound, song,
// part or pixel art, painted in the colour asked for. Pure: the page hands in how files are read.
import { COLOURS } from "./character-words.js";
import { understand, spoken } from "./hero-words.js";
import { heroOf } from "./cast.js";

const HUES = { ...COLOURS, golden: COLOURS.gold };
const FILLER = new Set("a an the and or my some me please make one two three of in on with for to it its is mm cm new nice cool".split(" "));
// Words that say the kind of thing, not which one.
const KINDS = { sound: "sound", sfx: "sound", noise: "sound", song: "song", music: "song", track: "song", theme: "song", pixel: "pixel", sprite: "pixel", part: "part", model: "thing" };
const ALSO = {
  home: ["house"], cabin: ["house"], cog: ["gear"], lantern: ["lamp"], treasure: ["chest"], automobile: ["car"], pine: ["tree", "park"], oak: ["tree", "park"],
  boom: ["explosion"], bang: ["explosion"], blast: ["explosion"], gunshot: ["pistol", "gun"], shot: ["pistol", "gun"], zap: ["laser"], footstep: ["step"],
};
// They help to choose, but are never what the wish is about.
const SIZES = new Set("little small big large huge tiny old tall".split(" "));
// Words that are a noise by themselves; any other single word does not bring a sound to another card.
const NOISES = new Set("boom bang blast explosion gunshot shot zap footstep step hit thunder rain wind click buzz fanfare splash slam".split(" "));
const AUDIO = new Set(["sound", "song"]);
const one = (word) => (word.length > 3 ? word.replace(/ies$/, "y").replace(/(?<=[sh])es$|(?<!s)s$/, "") : word);
const split = (text) => (String(text).toLowerCase().match(/[a-z]+/g) || []).map((w) => (w === "houses" ? "house" : one(w)));

const item = (kind, name, title, words, load) => ({ kind, name, title, names: split(`${name} ${title}`), words: split(words.join(" ")), load });

/** `read(path)` gives a file of the kit as text; `sounds` are the ready sounds and songs. */
export async function catalogue(read, sounds) {
  const json = async (path) => JSON.parse(await read(path));
  const [farm, wishes, parts, guide] = await Promise.all([
    json("templates/index.json"), json("templates/wishes/index.json"), json("mech/samples/index.json"), read("pixel/GUIDE.md"),
  ]);
  const things = [...farm.templates, ...wishes.templates].map((t) => item("thing", t.name, t.title, t.words, () => json(`templates/${t.recipe}`)));
  const machine = parts.map((p) => item("part", p.file.replace(/\.json$/, ""), p.title, split(p.words), () => json(`mech/samples/${p.file}`)));
  const pixel = JSON.parse(/```json\n([\s\S]*?)```/.exec(guide)[1]);
  const audio = sounds.map((s) => item(s.kindGroup === "music" ? "song" : "sound", s.id, s.name,
    [s.recipe.kind, s.recipe.mood || ""], async () => structuredClone(s.recipe)));
  return [...things, ...machine, item("pixel", pixel.name, "Knight", ["warrior", "character"], async () => structuredClone(pixel)), ...audio];
}

/** { item, hue, spot, missed } for the closest ready thing, or null. `kind` is the card chosen. */
export function findReady(wish, all, kind = "thing") {
  const list = split(wish);
  const said = list.map((w) => KINDS[w]).find(Boolean);
  const hue = list.find((w) => Object.hasOwn(HUES, w)) || null;
  const asked = list.filter((w) => !FILLER.has(w) && !KINDS[w]);
  const things = asked.filter((w) => !Object.hasOwn(HUES, w) && !SIZES.has(w));
  // The word the wish is about: the last one before "with", "for" or "of".
  const cut = list.findIndex((w, i) => i && ["with", "for", "of", "on", "in"].includes(w));
  const head = (cut < 0 ? list : list.slice(0, cut)).filter((w) => things.includes(w)).at(-1);
  // A colour before another word names a piece: "a barn with a green roof".
  const after = hue ? list.slice(list.indexOf(hue) + 1).find((w) => !FILLER.has(w)) : null;
  const spot = things.includes(after) && after !== head ? after : null;
  const nouns = things.filter((w) => w !== spot);
  if (!nouns.length) {
    const first = said && all.find((i) => i.kind === said);
    return first ? { item: first, hue, spot: null, missed: [] } : null;
  }
  let best = null;
  for (const entry of all) {
    const hit = (w) => [w, ...(ALSO[w] || [])].reduce((score, v) => Math.max(score, entry.names.includes(v) ? 3 : entry.words.includes(v) ? 2 : 0), 0);
    const matched = nouns.filter(hit);
    if (!matched.length) continue;
    // One word is enough only when it is in the title (a "dog house" is not a dog, and a tag is not a title).
    const several = matched.length > 1, names = [head, ...(ALSO[head] || [])].filter(Boolean);
    const main = entry.title.toLowerCase().split(/ (?:with|of|on|at|that|in|for) /)[0];
    const modifier = /\b(house|tree)$/.test(main) && !names.some((w) => main.endsWith(w));
    const titled = matched.includes(head) && (said === entry.kind || (names.some((w) => entry.names.includes(w)) && !modifier));
    if (!several && !titled) continue;
    if (AUDIO.has(entry.kind) && !AUDIO.has(said || kind) && !several && !nouns.some((w) => NOISES.has(w))) continue;
    const score = asked.filter((w) => w !== spot).reduce((sum, w) => sum + (Object.hasOwn(HUES, w) ? Math.min(1, hit(w)) : hit(w)), 0)
      + nouns.filter((w) => ALSO[w]?.length > 1 && ALSO[w].every((v) => entry.names.includes(v))).length // a pine: the park tree
      + (entry.kind === (said || kind) ? (said ? 4 : 1.5) : 0) - entry.names.length / 100;
    if (!best || score > best.score) best = { score, item: entry, matched };
  }
  if (!best) { // some music is still music; saying() names the words that were not matched
    const song = said === "song" && all.find((i) => i.kind === "song");
    return song ? { item: song, hue, spot: null, missed: nouns } : null;
  }
  return { item: best.item, hue, spot, missed: nouns.filter((w) => !best.matched.includes(w)) };
}

const paints = (find) => find.hue && (find.item.kind === "thing" || find.item.kind === "part");
const shade = (hex, by) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * by).toString(16).padStart(2, "0")).join("")}`;
const volume = (part) => (part.size || [1, 1, 1]).reduce((a, b) => a * b, 1) * (part.repeat?.count || 1);

/** { recipe, said } when the words are about a person, else null. */
const WHO = new Set("hero knight warrior paladin wizard mage sorcerer witch robot mech android adventurer explorer archer ranger ninja farmer pirate captain girl boy man woman person".split(" "));
export function findHero(wish, kind) {
  const got = understand(wish), list = split(wish);
  const cut = list.findIndex((w, i) => i && ["with", "for", "of", "on", "in", "without"].includes(w));
  const head = (cut < 0 ? list : list.slice(0, cut)).filter((w) => !FILLER.has(w) && !SIZES.has(w) && !Object.hasOwn(HUES, w) && w !== "no").at(-1);
  if (kind === "pixel" || !WHO.has(head)) return null;
  // "a girl": nothing sets her apart yet, but the Studio was asked for a person, so a plain one is made.
  return got.hero ? { recipe: got.hero, said: spoken(got) } : { recipe: heroOf(wish), said: "A plain hero. Try: knight, wizard, robot, archer, pirate." };
}

/** The recipe in the colour asked for: the named piece, or its main colour. A copy. */
export function paint(recipe, find) {
  if (!paints(find)) return recipe;
  const hex = HUES[find.hue], made = structuredClone(recipe);
  if (find.item.kind === "part") return { ...made, colour: hex };
  const solid = made.parts.filter((p) => !p.cut && p.colour && !/glass/.test(p.colour));
  const named = find.spot ? solid.filter((p) => split(p.name).includes(find.spot)) : [];
  find.painted = named.length ? find.spot : null;
  const sizes = new Map();
  for (const p of solid) sizes.set(p.colour, (sizes.get(p.colour) || 0) + volume(p));
  const main = named[0]?.colour ?? [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0];
  const base = String(main).replace(/_(dark|light)$/, "");
  for (const p of named.length ? named : solid) {
    if (p.colour === base || p.colour === main) p.colour = hex;
    else if (p.colour === `${base}_dark`) p.colour = shade(hex, 0.75);
  }
  return made;
}

/** What to tell the person. Call after paint(). */
export function saying(find) {
  const { item: thing, hue, missed } = find;
  if (find.painted === undefined && paints(find) && find.spot && thing.kind === "thing") find.painted = find.spot; // not painted yet
  const colour = !hue ? "" : paints(find) ? `, ${find.painted ? `${find.painted} ` : ""}painted ${hue}` : "";
  const gone = paints(find) && find.spot && find.painted === null ? ` It has no ${find.spot} piece.` : "";
  const none = hue && !paints(find) ? ` A ${thing.kind === "pixel" ? "pixel picture keeps its own colours" : `${thing.kind} has no colour`}.` : "";
  const left = missed.length ? ` Not matched: ${missed.slice(0, 4).map((w) => w.slice(0, 16)).join(", ")}.` : "";
  return `Closest ready thing: ${thing.title}${colour}.${gone}${none}${left}`;
}
