// What a hero's words mean: spelling slips read, colours tied to the thing after them,
// "no" and "without", and an honest line about what was and was not understood.
import { COLOURS } from "./character-words.js";
import { heroOf } from "./cast.js";

export const HUES = { ...COLOURS, golden: COLOURS.gold };
const KINDS = "knight warrior paladin wizard mage sorcerer witch robot mech android adventurer explorer archer ranger ninja farmer pirate captain".split(" ");
// Words that change nothing you can see by themselves: they never count as understood.
const SMALL = "small tiny short little".split(" ");
const PLAIN = ["hero", ..."girl boy man woman person big huge tall giant".split(" "), ...SMALL];
const MAKES = [...KINDS, ...PLAIN];
// A thing that can be coloured or taken away: its name for a sentence, and its parts.
export const THINGS = {
  cape: ["cape", "cape"], cloak: ["cape", "cape"], hat: ["hat", "brim hat_top"], helmet: ["helmet", "helm crest"], helm: ["helmet", "helm crest"],
  sword: ["sword", "sword"], shield: ["shield", "shield"], eyes: ["eyes", "eye_l eye_r"], hair: ["hair", "hair hair_top"],
  staff: ["staff", "staff orb"], bow: ["bow", "tool"], hood: ["hood", "hat_top"],
  boots: ["boots", "boot_l boot_r"], trousers: ["trousers", "leg_l leg_r shin_l shin_r"], pants: ["trousers", "leg_l leg_r shin_l shin_r"], legs: ["trousers", "leg_l leg_r shin_l shin_r"],
};
const CLOTHES = "dress shirt coat clothes armour armor tunic robe".split(" ");
const FILLER = "a an the and or with in on of his her its their".split(" ");
const KNOWN = [...MAKES, ...Object.keys(HUES), ...Object.keys(THINGS), ...CLOTHES, ...FILLER, "no", "without"];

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

/** { hero | null, understood, unknown, missing, foreign }. `typing` leaves a half written last word alone. */
export function understand(text, { typing = false } = {}) {
  const raw = String(text ?? "").toLowerCase();
  const list = (raw.match(/[a-z]+/g) || []).slice(0, 60);
  if (typing && /[a-z]$/.test(raw) && !KNOWN.includes(list.at(-1)) && KNOWN.some((k) => k.startsWith(list.at(-1)))) list.pop();
  const foreign = !list.length && /[^\s.,!?'"a-z{}:]/.test(raw);
  const understood = [], unknown = [], kept = [], paint = [], gone = [], held = [], plain = [];
  let hue = null, no = false, sure = false;
  for (const word of list.map(spell)) {
    if (word === "no" || word === "without") { no = true; continue; }
    if (FILLER.includes(word)) continue;
    if (Object.hasOwn(THINGS, word)) {
      const [name, parts] = THINGS[word];
      if (no) gone.push({ name, parts: parts.split(" ") });
      else if (hue) paint.push({ name, hue, parts: parts.split(" ") });
      else { kept.push(word); held.push(word); }
    } else if (CLOTHES.includes(word) && hue) { kept.push(hue); understood.push(`${hue} clothes`); sure = true; }
    else if (Object.hasOwn(HUES, word)) {
      if (hue) { kept.push(hue); understood.push(hue); sure = true; }
      hue = word;
      continue;
    } else if (MAKES.includes(word)) {
      if (hue) { kept.push(hue); understood.push(hue); }
      kept.push(word);
      if (KINDS.includes(word)) { understood.push(word); sure = true; } else plain.push(word);
    } else unknown.push(word);
    [hue, no] = [null, false];
  }
  if (hue) { kept.push(hue); understood.push(hue); sure = true; }
  // A cape and its colour are read by the hero maker itself.
  const capes = paint.filter((p) => p.name === "cape");
  for (const c of capes) { kept.push(c.hue === "golden" ? "gold" : c.hue, "cape"); understood.push(`${c.hue} cape`); sure = true; }

  if (plain.includes("hero") && plain.some((w) => SMALL.includes(w))) { understood.push("small hero"); sure = true; }
  const hero = heroOf(kept.join(" ")), bare = heroOf("");
  const has = (who, name, parts) => (name !== "bow" || who.name === "archer_hero") && who.parts.some((p) => parts.includes(p.name));
  const missing = [], absent = [];
  // A thing by its own name counts when the hero has it, and changes it only when a plain hero has not.
  for (const word of held) {
    const [name, list] = THINGS[word], parts = list.split(" ");
    if (!has(hero, name, parts)) absent.push(name);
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
  return { hero: sure ? hero : null, understood, unknown: [...new Set(unknown)], missing, plain, foreign };
}

const short = (word) => (word.length > 16 ? `${word.slice(0, 16)}...` : word);

/** The line under the words box. */
export function spoken({ hero, understood, unknown, missing, plain = [], foreign }) {
  if (foreign) return "I only read English words for now. Nothing changed.";
  const lines = [
    understood.length && hero && `Understood: ${[...new Set(understood)].join(", ")}.`,
    missing.length && `No ${missing.join(", ")} on this hero.`,
    unknown.length && `Not known yet: ${unknown.slice(0, 4).map(short).join(", ")}.`,
    !hero && plain.some((w) => w !== "hero") && `By itself, "${plain.find((w) => w !== "hero")}" does not change the hero yet.`,
    !hero && "Nothing changed. Try: knight, wizard, robot, archer, pirate.",
  ];
  return lines.filter(Boolean).join(" ");
}
