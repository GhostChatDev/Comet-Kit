// What words mean for a painted person: "an old smith with a red beard and no apron, holding a sword".
// A kind of person starts anew; without one the person on the page is changed. What was not understood is said.
import { HUES, HAIR, tone } from "./painted-colours.js";

// other names -> the people in five.js and more.js
const KINDS = { baker: "baker", cook: "baker", chef: "baker", ninja: "ninja", grandmother: "grandmother", grandma: "grandmother", granny: "grandmother", grandfather: "grandfather", grandpa: "grandfather", grandad: "grandfather", smith: "smith", blacksmith: "smith", child: "child", kid: "child", boy: "child", girl: "child", farmer: "farmer", traveller: "traveller", traveler: "traveller", wanderer: "traveller", man: "man", woman: "woman" };
const MOODS = { happy: "glad", glad: "glad", cheerful: "glad", friendly: "kind", kind: "kind", gentle: "kind", joyful: "joy", laughing: "joy", angry: "stern", stern: "stern", grim: "stern", serious: "stern", brave: "keen", keen: "keen", determined: "keen", calm: "calm" };
const BUILDS = { slim: "slim", thin: "slim", skinny: "slim", stout: "stout", fat: "stout", chubby: "stout", plump: "stout", strong: "strong", muscular: "strong" };
// a thing -> [word of the recipe, style, extra]
const THINGS = {
  hat: ["hat", "cap"], cap: ["hat", "cap"], toque: ["hat", "toque"], hood: ["hat", "hood"], scarf: ["scarf", "neck"], shawl: ["scarf", "shawl"], apron: ["apron"], belt: ["belt"], sash: ["belt", "sash"],
  shirt: ["top"], top: ["top"], jacket: ["top", "long"], sweater: ["top", "long"], tunic: ["top", "long", "wrap"], sleeves: ["top"], vest: ["top", "bare"], trousers: ["legs", "long"], pants: ["legs", "long"], shorts: ["legs", "short"], skirt: ["legs", "skirt"], dress: ["legs", "skirt"],
  boots: ["shoes", "boots"], shoes: ["shoes", "low"], hair: ["hair"], bun: ["hair", "bun"], beard: ["beard", "full"], moustache: ["beard", "moustache"], mustache: ["beard", "moustache"], eyes: ["eyes"], glasses: ["eyes", null, "glasses"], freckles: ["eyes", null, "freckles"], lashes: ["eyes", null, "lashes"], nose: ["nose"], skin: ["skin"],
  sword: ["item", "sword"], hammer: ["item", "hammer"], stick: ["item", "stick"], cane: ["item", "stick"], staff: ["item", "stick"], peel: ["item", "peel"], pinwheel: ["item", "pinwheel"], basket: ["other", "basket"],
};
// a word before a thing that is its style
const STYLES = { hair: { short: "short", messy: "messy", wild: "messy" }, top: { rolled: "rolled", short: "rolled", long: "long", bare: "bare" }, legs: { short: "short", long: "long" }, scarf: { long: "tails", flying: "tails" }, nose: { big: "broad", broad: "broad", wide: "broad", long: "long", round: "round", small: "small" }, shoes: { high: "boots", low: "low" }, hat: { chef: "toque", chefs: "toque", baker: "toque", ninja: "hood" }, apron: {}, beard: {} };
const NO = ["no", "not", "without"], SMALL = "a an the and or with in on of his her their has have wears wearing holding holds carrying carries or who is very year years person hero somebody , -".split(" ");
const KNOWN = [...new Set([...Object.keys(KINDS), ...Object.keys(MOODS), ...Object.keys(BUILDS), ...Object.keys(THINGS), ...Object.keys(HUES), ...Object.values(STYLES).flatMap(Object.keys), "blond", "blonde", "bald", "old", "young", "light", "dark", "pale", "tan", "aged", "age"])];

// one letter wrong, missing, extra, or two swapped; only in longer words that begin alike
function slip(word) {
  if (word.length < 5 || KNOWN.includes(word) || SMALL.includes(word)) return word;
  const near = (a, b) => { if (a[0] !== b[0] || Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const rest = (x, y) => a.slice(i + x) === b.slice(i + y); return rest(1, 1) || rest(1, 0) || rest(0, 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(2, 2)); };
  return KNOWN.find((k) => k.length > 3 && near(word, k)) || word;
}

/** (words, the recipe now, { name: recipe }) as objects of readRecipe -> { recipe, understood, left, fresh }; the given ones are not changed. */
export function personFromWords(text, now, people) {
  const words = (String(text ?? "").toLowerCase().replace(/['’]s\b/g, "").match(/\p{L}+|\d+|,/gu) || []).slice(0, 80).map(slip), understood = [], left = [];
  const isKind = (i) => Object.hasOwn(KINDS, words[i]) && !(Object.hasOwn(THINGS, words[i + 1] || "") && STYLES[THINGS[words[i + 1]][0]]?.[words[i]]);
  const first = words.findIndex((w, i) => isKind(i) && !NO.includes(words[i - 1])), kind = first < 0 ? null : KINDS[words[first]], r = structuredClone(kind ? people[kind] : now);
  if (kind) { r.who = words[first]; understood.push(words[first]); if (words[first] === "girl") r.eyes.with = ["lashes"]; }
  let hue = null, shade = null, style = null, no = false, gone = null, used = [];
  const clear = () => { hue = shade = style = null; no = false; used = []; }, drop = () => { left.push(...used); clear(); };
  const take = (word, name, extra) => {
    const it = r[name], said = [...used, word].join(" "), colour = tone(name, hue, shade);
    if (no) {
      if (extra) it.with = it.with.filter((w) => w !== extra); else if (["hair", "item"].includes(name)) { it.style = name === "hair" ? "none" : null; it.on = name === "hair"; }
      else if (name === "other") it.style = "hip"; else if (name === "top") it.style = "bare"; else if (["hat", "scarf", "apron", "belt", "beard"].includes(name)) { Object.assign(it, { on: false, style: null, colour: null, with: [] }); } else return drop(), left.push(word);
      understood.push(`no ${word}`); clear(); gone = true; return;
    }
    const worn = it.on && it.style;                                // a red hat on the baker stays a chef's hat
    it.on = true; if (colour) it.colour = colour; if (extra && !it.with.includes(extra)) it.with.push(extra);
    const own = THINGS[word][1], fits = style && STYLES[name]?.[style]; if (fits) it.style = fits; else if (own && !(worn && ["hat", "scarf", "shoes"].includes(word))) it.style = own; else if (word === "shirt" && it.style === "bare") it.style = "rolled";
    if (name === "hat" && !colour && (it.style === "toque" || !it.colour)) it.colour = it.style === "toque" ? "#f4ecdc" : "#4f8a5e";
    if (style && !fits) { left.push(style); understood.push(said.replace(`${style} `, "")); } else understood.push(said);
    if (name === "hair" && it.style === "none") it.style = "short";
    if (name === "hair" && colour && r.beard.on && !words.some((w) => ["beard", "moustache", "mustache"].includes(w))) r.beard.colour = colour;
    clear();
  };
  words.forEach((w, i) => {
    if (i === first || SMALL.includes(w)) { if (w === "," || w === "and") { if (used.length) drop(); no = no && w === "and" ? no : false; } if (gone && (w === "or" || (w === "and" && words.slice(0, i).includes("without") && Object.hasOwn(THINGS, words[i + 1] || "")))) no = true; gone = null; return; }
    if (NO.includes(w)) { no = true; return; }
    if (/^\d+$/.test(w)) { const n = Math.min(95, Math.max(4, Number(w))); if (/^(year|years|old)$/.test(words[i + 1] || "") || /^(age|aged)$/.test(words[i - 1] || "")) { r.age = n; understood.push(`${n} years old`); } else left.push(w); return; }
    if (w === "age" || w === "aged" || (w === "old" && /^years?$/.test(words[i - 1] || ""))) return;
    if (w === "bald") { r.hair.style = no ? "short" : "none"; r.hair.on = true; understood.push("bald"); no = false; return; }
    if (w === "old" || w === "young") { r.age = w === "old" ? 76 : r.age < 18 ? r.age : 20; understood.push(w); return; }
    if (Object.hasOwn(THINGS, w)) return take(w, THINGS[w][0], THINGS[w][2]);
    const ahead = words.slice(i + 1).find((x) => !Object.hasOwn(HUES, x) && x !== "light" && x !== "dark"), goal = Object.hasOwn(THINGS, ahead || "") ? THINGS[ahead][0] : null;
    if (goal && Object.hasOwn(STYLES[goal] || {}, w)) { style = w; used.push(w); return; }
    if (w === "light" || w === "dark" || w === "pale" || w === "tan") { shade = w; used.push(w); return; }
    if (Object.hasOwn(HUES, w) || ((w === "blond" || w === "blonde") && goal)) { if (hue) left.push(hue); hue = w; used.push(w); return; }
    if (w === "blond" || w === "blonde") { Object.assign(r.hair, { colour: HAIR.blond, on: true }); understood.push(w); return; }
    if (Object.hasOwn(MOODS, w)) { r.mood.style = MOODS[w]; r.mood.on = true; understood.push(w); return; }
    if (Object.hasOwn(BUILDS, w)) { r.build.style = BUILDS[w]; r.build.on = true; understood.push(w); return; }
    left.push(w); clear();
  });
  if (used.length) drop();
  return { recipe: r, understood, left: [...new Set(left)], fresh: Boolean(kind) };
}

/** The line under the words. */
export function answer({ understood, left, fresh }, who) {
  const few = (list) => list.slice(0, 5).map((w) => w.slice(0, 20)).join(", ") + (list.length > 5 ? ` and ${list.length - 5} more` : "");
  if (!understood.length) return `${left.length ? `I do not know: ${few(left)}. ` : ""}Nothing changed. Try: an old smith with a red beard and a sword.`;
  return `${fresh ? "Painted" : `Changed on the ${who}`}: ${understood.join(", ")}.${left.length ? ` I do not know: ${few(left)}.` : ""}`;
}
