// From a sentence to a wish. Each colour goes to the thing it is said of; a word with one letter
// wrong is still read; what is not known is said, and nothing here throws.
import { KIND_WORDS, COLOURS, TONES, THINGS, HATS, WINGS, DESCRIBE, PLAIN } from "./words-list.js";
import { secondKind, dressed, slip } from "./words-roles.js";
import { shift } from "./kit/palette.js";

const VOCABULARY = [...KIND_WORDS.keys(), ...COLOURS.keys(), ...TONES.keys(), ...THINGS.keys(), ...HATS.keys(), ...WINGS.keys(), ...DESCRIBE.keys(), "without"];
const KNOWN = new Set([...VOCABULARY, ...PLAIN, "no", "not"]);

/** One letter changed, added, left out, or two neighbours swapped. */
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

// Real words that are one letter from a known one: they are not read as typing mistakes.
const REAL = new Set(("mouse horse house moose goose rose moon star boat beat bean boot coat cart card care cane case lion wolf duck goat frost "
  + "front bead bend band sand hand land want went wine ring sing bag big dig pig log dot cot hot pot lot cow how now row tow box host most "
  + "post bone zone tone lone done gone bold cold hold fold told beer deer dear near year rear pear tear bread break brain train rain nail "
  + "mail sail pail hail jail snail shall spell smell stall spill skill").split(" "));

/** The known word this one stands for: itself, its singular, or one letter away. A typing
    mistake rarely changes the first letter, so that one must agree. */
function reading(word) {
  if (KNOWN.has(word)) return word;
  const singles = [word.replace(/ies$/, "y"), word.replace(/es$/, ""), word.replace(/s$/, "")];
  const single = singles.find((w) => w !== word && KNOWN.has(w));
  if (single) return single;
  if (word.length < 4 || singles.some((w) => REAL.has(w)) || REAL.has(word)) return null;
  return [word, ...singles].flatMap((w) => VOCABULARY.filter((v) => v.length >= 4 && v[0] === w[0] && near(w, v)))[0]
    ?? VOCABULARY.find((v) => slip(word, v)) ?? null;
}

function tokens(sentence) {
  const text = typeof sentence === "string" ? sentence.slice(0, 2000).toLowerCase() : "";
  return text.replace(/t[- ]rex/g, "trex").split(/[^a-z]+/).filter(Boolean).slice(0, 120);
}

/** Gives colours to a place: the first is its colour, a second one is the second colour. */
function give(colours, key, list) {
  if (!list.length) return;
  const [first, second] = list;
  if (colours[key] === undefined) colours[key] = first;
  else if (colours.second === undefined) colours.second = first;
  if (second !== undefined && colours.second === undefined) colours.second = second;
}

export function wishFromWords(sentence) {
  const wish = { colours: {} }, used = [], unknown = [];
  const said = tokens(sentence);
  const words = said.map((raw) => {
    const word = reading(raw);
    if (word === null) { if (!unknown.includes(raw)) unknown.push(raw); return ""; }
    if (!PLAIN.has(word)) used.push(word === raw ? raw : `${raw} (${word})`);
    return word;
  }).filter(Boolean);
  // Colours wait here for the thing they are said of; after "is" they look back instead.
  const trade = { kinds: [], dropped: [] };
  let waiting = [], tone = 0, no = false, last = "main", back = false, hatType, wingType, big = 0, long = null, wantsWings = false;
  const taken = (key) => { give(wish.colours, key, waiting); waiting = []; };
  words.forEach((word, i) => {
    const next = words[i + 1];
    if (word === "no" || word === "not" || word === "without") { no = true; return; }
    if (word === "is" || word === "are") { back = true; return; }
    if (TONES.has(word)) { tone = TONES.get(word); return; }
    if (COLOURS.has(word)) {
      const colour = tone ? shift(COLOURS.get(word), 0, 0, tone) : COLOURS.get(word);
      tone = 0;
      // "Blond" is only ever said of hair.
      if (word.startsWith("blond")) wish.colours.hair = colour;
      else if (back) give(wish.colours, last, [colour]);
      else waiting.push(colour);
      return;
    }
    // "One big eye": the words that say how may stand between.
    if (word === "one" && /^eye/.test(words.slice(i + 1).find((w) => !DESCRIBE.has(w)) ?? "")) { wish.oneEye = true; return; }
    if ((word === "two" || word === "four") && /^leg/.test(next ?? "")) { wish.legCount = word === "two" ? 2 : 4; return; }
    // A word that names the sort of the thing after it: "bee wings", "wizard hat".
    if (WINGS.has(word) && /^wing/.test(next ?? "")) {
      wingType = WINGS.get(word);
      // An angel's wings are white, unless a colour is said.
      if (word === "angel" && !waiting.length) wish.colours.wings ??= COLOURS.get("white");
      return;
    }
    if (HATS.has(word) && (next === "hat" || (next === "cap" && word !== "cap"))) { hatType = HATS.get(word); return; }
    const kind = KIND_WORDS.get(word);
    if (kind) {
      const { kind: name, ...more } = kind;
      // Two kinds side by side are a trade and who plies it; a kind further off has no place.
      const beside = trade.at !== undefined && words.slice(trade.at + 1, i).every((w) => DESCRIBE.has(w) || COLOURS.has(w));
      trade.at = i;
      if (wish.kind !== undefined && !secondKind(wish, trade, name, more, beside)) { trade.dropped.push(word); waiting = []; return; }
      if (wish.kind === undefined) { wish.kind = name; Object.assign(wish, more); }
      taken("main");
      last = "main"; back = false; big = 0;
      return;
    }
    const about = THINGS.get(word);
    if (about) {
      const { thing, colour } = about;
      if (thing === "wings") { wantsWings = !no; if (no) wish.wings = false; }
      else if (thing === "hat") { if (!no) wish.hat = "cap"; }
      else if (thing === "eyes") { if (big > 0) wish.bigEyes = true; }
      else if (thing === "tail") { if (no) wish.tail = false; else if (long !== null) wish.tail = long ? "long" : "short"; }
      // A rabbit's ears are long already; no other ears can be made longer yet.
      else if (thing === "ears") { if ((big > 0 || long) && wish.kind !== "rabbit") trade.dropped.push("long ears"); }
      else if (thing === "helmet") { if (!no) wish.hat = "helmet"; }
      else if (thing === "legs") { if (long !== null) wish.legs = long ? 1.3 : 0.8; }
      else if (thing === "head") { if (big) wish.head = big > 0 ? 1.18 : 0.87; }
      else if (thing) wish[thing] = !no;
      if (colour) { taken(colour); last = colour; } else waiting = [];
      no = false; back = false; big = 0; long = null;
      return;
    }
    const how = DESCRIBE.get(word);
    if (how) {
      // "Big" before eyes or head is about them, not about the whole.
      const about2 = THINGS.get(next)?.thing;
      // "A tiny crown" is a crown, not a tiny whole.
      if (how.size && about2 && about2 !== "legs") { big = how.size > 1 ? 1 : -1; if (about2 === "tail") long = how.size > 1; return; }
      if (word === "long" && about2 === "ears") { long = true; return; }
      if ((word === "long" || word === "short") && (about2 === "tail" || about2 === "legs")) { long = word === "long"; return; }
      Object.assign(wish, how);
    }
  });
  // Colours said after everything are the body's when it has none yet, else the last thing's.
  give(wish.colours, wish.colours.main === undefined && !back ? "main" : last, waiting);
  wish.kind ??= "dragon";
  // A mushroom's cap is a part of it, not a hat: its colour is the mushroom's.
  if (wish.kind === "mushroom" && wish.hat === "cap" && !wingType) {
    delete wish.hat;
    if (wish.colours.hat) wish.colours.main = wish.colours.hat;
    delete wish.colours.hat;
  }
  // Leaves are the colour a tree spirit is called by.
  if (wish.colours.leaves && wish.kind === "tree spirit") wish.colours.main = wish.colours.leaves;
  if (wingType) wish.wings = wingType;
  else if (wantsWings && wish.kind === "bee") wish.wings = "bee";
  else if (wantsWings && wish.kind !== "bird") wish.wings = wish.kind === "dragon" || wish.kind === "dinosaur" ? "skin" : "feather";
  if (hatType) wish.hat = hatType;
  else if (wish.hat === "cap" && wish.kind === "wizard") wish.hat = "wizard";
  dressed(wish, trade);
  return { wish, used, unknown, dropped: trade.dropped };
}
