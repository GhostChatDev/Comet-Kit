// What a hero's words mean: spelling slips read, colours tied to the thing after them, "no" and
// "without", another hero's things ("pirate hat"), and an honest line about what was left out.
import { COLOURS } from "./character-words.js";
import { heroOf } from "./cast.js";
import { ALL_KINDS as READY } from "./block-kinds.js";
import { borrow } from "./hero-borrow.js";

export const HUES = { ...COLOURS, golden: COLOURS.gold };
const KINDS = "knight warrior paladin wizard mage sorcerer witch robot mech android adventurer explorer archer ranger ninja farmer pirate captain norseman samurai princess queen astronaut spaceman doctor nurse chef cook skater police cop grandpa grandfather grandma grandmother".split(" ");
// Words that change nothing you can see by themselves: they never count as understood.
const SMALL = "small tiny short little".split(" ");
const SIZES = ["big", "huge", "tall", "giant", ...SMALL];
const PLAIN = ["hero", ..."girl boy man woman person".split(" "), ...SIZES];
const MAKES = [...KINDS, ...PLAIN];
// Two words for one hero count once.
const ONE = { warrior: "knight", paladin: "knight", mage: "wizard", sorcerer: "wizard", witch: "wizard", mech: "robot", android: "robot", explorer: "adventurer", ranger: "archer", captain: "pirate", norseman: "viking", queen: "princess", spaceman: "astronaut", nurse: "doctor", cook: "chef", cop: "police", grandfather: "grandpa", grandmother: "grandma" };
const one = (kind) => ONE[kind] || kind;
// A thing that can be coloured or taken away: its name for a sentence, and its parts.
export const THINGS = {
  cape: ["cape", "cape"], cloak: ["cape", "cape"], hat: ["hat", "brim hat_top"], helmet: ["helmet", "helm crest"], helm: ["helmet", "helm crest"],
  sword: ["sword", "sword"], shield: ["shield", "shield"], eyes: ["eyes", "eye_l eye_r"], hair: ["hair", "hair hair_top"],
  staff: ["staff", "staff orb"], bow: ["bow", "tool"], hood: ["hood", "hat_top"],
  boots: ["boots", "boot_l boot_r"], trousers: ["trousers", "leg_l leg_r shin_l shin_r"], pants: ["trousers", "leg_l leg_r shin_l shin_r"], legs: ["trousers", "leg_l leg_r shin_l shin_r"],
};
const CLOTHES = "dress shirt coat clothes armour armor tunic robe".split(" ");
const ARTICLES = "a an the any his her its their".split(" ");
const FILLER = [...ARTICLES, ..."and or nor with in on of for".split(" ")];
const GLUE = "who has have having that is wearing wears holding holds carrying carries do does want wants 3d".split(" "); // never read as a slip
const NO = ["no", "not", "without"];
const BODY_PARTS = ["head", "body", "arms"]; // only with a hero's name before them: "robot arms"
const KNOWN = [...MAKES, ...Object.keys(HUES), ...Object.keys(THINGS), ...CLOTHES, ...FILLER, ...NO, ...BODY_PARTS];
// Who has a thing this hero lacks, to say how to get it.
const DONOR = { bow: "archer", staff: "wizard", sword: "knight", shield: "knight", helmet: "knight", hat: "wizard", cape: "knight", hood: "ninja" };

// One letter wrong, missing, extra, or two swapped.
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  const rest = (x, y) => a.slice(i + x) === b.slice(i + y);
  return (a.length >= 6 && rest(1, 1)) || rest(1, 0) || rest(0, 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(2, 2));
}
// Only longer words with the right first letter: "crown" is not "brown".
const spell = (word) => (KNOWN.includes(word) || word.length < 5 ? word : KNOWN.find((k) => k[0] === word[0] && near(word, k)) || word);

/** Colour one thing of the hero; false when it has none. */
export function paintThing(hero, name, parts, hex) {
  const own = hero.parts.filter((p) => parts.includes(p.name));
  if (name === "hair" && own.length) hero.palette.hair = hex;
  // A robot's eyes glow: the colour of the glow changes, so it keeps its robot face.
  else if (name === "eyes" && own.some((p) => p.colour === "glow")) hero.palette.glow = hex;
  else if (own.length) for (const p of own) p.colour = hex;
  else return false;
  return true;
}

const isThing = (word) => Object.hasOwn(THINGS, word) || BODY_PARTS.includes(word);
/** The word this colour or size is about: the next one that is not another colour. */
function about(words, i) {
  let j = i + 1;
  while (Object.hasOwn(HUES, words[j])) j += 1;
  return words[j];
}
const denied = (words, i) => {
  let j = i - 1;
  while (ARTICLES.includes(words[j])) j -= 1;
  return NO.includes(words[j]);
};

// Which hero words only say whose thing it is: "pirate" in "a ninja with a pirate hat".
function owners(words) {
  const kinds = words.map((w, i) => (KINDS.includes(w) ? i : -1)).filter((i) => i >= 0);
  const whose = kinds.filter((i) => isThing(about(words, i)));
  const wanted = whose.filter((i) => !denied(words, i));
  // "A wizard hat" by itself asks for the wizard.
  const alone = whose.length === kinds.length && new Set(wanted.map((i) => one(words[i]))).size === 1;
  return new Set(alone ? whose.filter((i) => !wanted.includes(i)) : whose);
}

// "Without a helmet or sword": where the rest of that list is. "No cape and a sword" wants the sword,
// and in "no cape, sword and shield" the commas list what the hero does have unless it ends in "or".
function goneToo(words, i) {
  const found = [], waiting = [];
  for (let j = i + 1; [",", "and", "or", "nor"].includes(words[j]); j += 1) {
    const link = words[j];
    let article = false;
    for (j += 1; ARTICLES.includes(words[j]); j += 1) article = true;
    if (!Object.hasOwn(THINGS, words[j]) || (link === "and" && (article || waiting.length))) break;
    if (link === ",") waiting.push(j);
    else found.push(...waiting.splice(0), j);
  }
  return found;
}

/**
 * { hero | null, understood, unknown, left, missing, plain, foreign, cut }. `left` are words that were
 * read but not used. `typing` leaves a half written last word alone.
 */
export function understand(text, { typing = false } = {}) {
  const raw = String(text ?? "").toLowerCase();
  const all = raw.replace(/n['\u2019]t\b/g, " not").replace(/['\u2019]s\b/g, "").match(/[\p{L}\p{M}\p{N}]+|,/gu) || [];
  let count = 0;
  const end = all.findIndex((t) => t !== "," && (count += 1) > 60);
  const list = end < 0 ? all : all.slice(0, end);
  const every = [...KNOWN, ...GLUE];
  if (typing && /[a-z]$/.test(raw) && !every.includes(list.at(-1)) && every.some((k) => k.startsWith(list.at(-1)))) list.pop();
  const words = list.map((w) => (w === "," || GLUE.includes(w) ? w : spell(w)));
  const foreign = !words.some((w) => /[a-z]/.test(w)) && /[^\s.,!?'"a-z{}:]/.test(raw);
  const whose = owners(words), taken = new Set();
  const unknown = [], left = [], kept = [], paint = [], gone = [], held = [], plain = [], loans = [];
  let understood = [], hue = null, no = false, owner = null, sure = false;
  const takeAway = (word) => gone.push({ name: THINGS[word][0], parts: THINGS[word][1].split(" ") });
  words.forEach((word, i) => {
    if (word === "," || taken.has(i) || FILLER.includes(word) || GLUE.includes(word)) return;
    if (NO.includes(word)) { no = true; return; }
    if (whose.has(i)) { owner = one(word); return; }
    if (SIZES.includes(word) && isThing(about(words, i))) { left.push(word); return; } // a thing has one size
    if (Object.hasOwn(THINGS, word) || (owner && BODY_PARTS.includes(word))) {
      const [name, parts] = THINGS[word] || [word, ""];
      if (no && Object.hasOwn(THINGS, word)) {
        takeAway(word);
        for (const j of goneToo(words, i)) { takeAway(words[j]); taken.add(j); }
      } else if (owner) loans.push({ kind: owner, name, parts: parts ? parts.split(" ") : null, hue });
      else if (hue) paint.push({ name, hue, parts: parts.split(" ") });
      else { kept.push(word); held.push(word); }
    } else if (CLOTHES.includes(word) && hue) { kept.push(hue); understood.push(`${hue} clothes`); sure = true; }
    else if (Object.hasOwn(HUES, word)) {
      if (no && !isThing(about(words, i))) { left.push(word); no = false; return; }
      if (hue) { kept.push(hue); understood.push(hue); sure = true; }
      hue = word;
      return;
    } else if (MAKES.includes(word)) {
      if (hue) { kept.push(hue); understood.push(hue); }
      if (no && KINDS.includes(word)) left.push(word);
      else {
        kept.push(word);
        if (KINDS.includes(word)) { understood.push(word); sure = true; } else plain.push(word);
      }
    } else { unknown.push(word); if (hue) left.push(hue); }
    [hue, no, owner] = [null, false, null];
  });
  if (hue) { kept.push(hue); understood.push(hue); sure = true; }

  // One hero at a time: a later kind of hero takes over, so the other names are said to be left out.
  const winner = READY.slice(4).find((kind) => kept.some((w) => KINDS.includes(w) && one(w) === kind));
  const lost = winner ? kept.filter((w) => KINDS.includes(w) && one(w) !== winner) : [];
  // And one main colour: the first one named.
  const hues = kept.filter((w) => Object.hasOwn(HUES, w)), extra = hues.filter((h) => HUES[h] !== HUES[hues[0]]);
  left.push(...lost, ...extra);
  understood = understood.filter((u) => !lost.includes(u) && !extra.some((h) => u === h || u === `${h} clothes`));
  const used = kept.filter((w) => !lost.includes(w) && !extra.includes(w));
  // A cape and its colour are read by the hero maker itself.
  const capes = paint.filter((p) => p.name === "cape");
  for (const c of capes) { used.push(c.hue === "golden" ? "gold" : c.hue, "cape"); understood.push(`${c.hue} cape`); sure = true; }

  if (plain.includes("hero") && plain.some((w) => SMALL.includes(w))) { understood.push("small hero"); sure = true; }
  let hero = heroOf(used.join(" "));
  const bare = heroOf(""), missing = [], absent = [];
  // A girl, or a size this hero already is, changes nothing: that is said too.
  if (sure && !understood.includes("small hero")) {
    const made = JSON.stringify(hero);
    left.push(...plain.filter((word) => word !== "hero" && JSON.stringify(heroOf(used.filter((w) => w !== word).join(" "))) === made));
  }
  const lent = new Map(), emptied = []; // what each borrowed thing is called, and what a hand let go of
  for (const { kind, name, parts, hue: colour } of loans) {
    const got = borrow(hero, kind, name, parts);
    if (!got) { missing.push(`${kind} ${name}`); continue; }
    hero = got.hero;
    if (colour && parts) paintThing(hero, name, parts, HUES[colour]);
    // A borrowed thing that a later one pushes out of the hand was not used after all.
    const pushed = got.instead.filter((thing) => lent.has(thing));
    for (const thing of pushed) { understood = understood.filter((u) => u !== lent.get(thing)); left.push(lent.get(thing)); }
    const own = got.instead.filter((thing) => !lent.has(thing));
    emptied.push(...got.instead);
    lent.set(name, `${colour && parts ? `${colour} ` : ""}${kind} ${name}${own.length ? ` in place of the ${own.join(" and ")}` : ""}`);
    understood.push(lent.get(name));
    sure = true;
  }
  const has = (who, name, parts) => (name !== "bow" || who.name === "archer_hero") && who.parts.some((p) => parts.includes(p.name));
  // A thing by its own name counts when the hero has it, and changes it only when a plain hero has not.
  for (const word of held) {
    const [name, names] = THINGS[word], parts = names.split(" ");
    if (!has(hero, name, parts)) { if (!emptied.includes(name)) absent.push(name); }
    else if (sure || !has(bare, name, parts)) { understood.push(name); sure = true; }
  }
  for (const { name, hue: colour, parts } of paint.filter((p) => p.name !== "cape")) {
    if (!paintThing(hero, name, parts, HUES[colour])) { missing.push(name); continue; }
    understood.push(`${colour} ${name}`);
    sure = true;
  }
  for (const { name, parts } of gone) {
    hero.parts = hero.parts.filter((p) => !parts.includes(p.name));
    understood.push(`no ${name}`);
    sure = true;
  }
  if (sure) missing.push(...absent);
  return { hero: sure ? hero : null, understood, unknown: [...new Set(unknown)], left: [...new Set(left)], missing, plain, foreign, cut: end >= 0 };
}

const short = (word) => (word.length > 16 ? `${word.slice(0, 16)}...` : word);
const few = (words) => `${words.slice(0, 4).map(short).join(", ")}${words.length > 4 ? ` and ${words.length - 4} more` : ""}`;

/** The line under the words box. */
export function spoken({ hero, understood, unknown, left = [], missing, plain = [], foreign, cut }) {
  if (foreign) return "I only read English words for now. Nothing changed.";
  const want = missing.find((name) => Object.hasOwn(DONOR, name));
  const lines = [
    understood.length && hero && `Understood: ${[...new Set(understood)].join(", ")}.`,
    missing.length && `No ${missing.join(", ")} on this hero.${want ? ` Try "${DONOR[want]} ${want}".` : ""}`,
    hero && left.length && `Left out: ${few(left)}.`,
    unknown.length && `Not known yet: ${few(unknown)}.`,
    cut && "Only the first 60 words were read.",
    !hero && plain.some((w) => w !== "hero") && `By itself, "${plain.find((w) => w !== "hero")}" does not change the hero yet.`,
    !hero && "Nothing changed. Try: knight, wizard, robot, archer, pirate.",
  ];
  return lines.filter(Boolean).join(" ");
}
