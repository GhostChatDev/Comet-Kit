// Words to a grown person: "a tall old man with a white beard and a red jacket" gives the measures,
// the face it starts from, hair, eyes, skin and clothes. What was not understood is said, not hidden.
import { PEOPLE } from "./body-people.js";

const COLOURS = {
  red: [142, 52, 46], crimson: [128, 34, 42], orange: [176, 98, 48], mustard: [168, 128, 62], yellow: [186, 154, 70], olive: [104, 106, 66], green: [84, 112, 72],
  teal: [70, 118, 118], turquoise: [82, 142, 142], blue: [66, 90, 134], navy: [44, 56, 84], purple: [98, 72, 118], pink: [176, 112, 124], brown: [112, 84, 60],
  gold: [196, 156, 76], golden: [196, 156, 76], silver: [168, 170, 176], bronze: [156, 110, 66],
  tan: [158, 130, 96], beige: [168, 150, 122], cream: [196, 184, 160], white: [204, 200, 192], grey: [124, 126, 130], gray: [124, 126, 130], black: [44, 44, 48],
};
const HAIR = { black: [28, 24, 25], brown: [92, 58, 38], auburn: [122, 58, 34], red: [156, 74, 34], ginger: [168, 86, 38], blond: [186, 146, 92], blonde: [186, 146, 92], fair: [186, 146, 92], golden: [186, 146, 92], grey: [134, 130, 126], gray: [134, 130, 126], silver: [176, 172, 166], white: [186, 181, 173], dark: [40, 30, 28] };
const EYES = { blue: [92, 118, 146], green: [92, 128, 70], brown: [78, 50, 34], hazel: [116, 92, 52], grey: [120, 128, 134], gray: [120, 128, 134], dark: [50, 34, 28], black: [40, 28, 24], amber: [150, 102, 46], teal: [62, 118, 112] };
const SKIN = { pale: [222, 184, 158], fair: [214, 175, 146], light: [212, 172, 140], tan: [190, 142, 108], olive: [184, 142, 106], tanned: [186, 138, 102], brown: [150, 104, 76], dark: [122, 82, 60], black: [104, 70, 52] };
const STYLE = { ponytail: "tail", tail: "tail", bun: "bun", bob: "bob", crop: "crop", cropped: "crop", buzzcut: "crop", buzz: "crop", curls: "curls", curly: "curls", coils: "curls", afro: "afro" };
const THINGS = {
  hair: "hair", eyes: "eyes", eyed: "eyes", skin: "skin", skinned: "skin", beard: "beard", bearded: "beard", moustache: "beard", freckles: "freckles", freckled: "freckles", stubble: "stubble", unshaven: "stubble",
  top: "cloth", clothes: "cloth", haired: "hair",
};
// What is worn, as [the place on the body, which one, whose colour the word before it is].
const WORN = {
  jacket: ["top", "jacket", "cloth"], coat: ["top", "coat", "cloth"], shirt: ["top", "shirt", "cloth"], blouse: ["top", "shirt", "cloth"], tee: ["top", "tee", "cloth"], sweater: ["top", "sweater", "cloth"], jumper: ["top", "sweater", "cloth"],
  pullover: ["top", "sweater", "cloth"], cardigan: ["top", "sweater", "cloth"], dress: ["top", "dress", "cloth"], gown: ["top", "dress", "cloth"], sundress: ["top", "sundress", "cloth"], armour: ["top", "armour", "metal"], armor: ["top", "armour", "metal"],
  trousers: ["bottom", "trousers", "trousers"], pants: ["bottom", "trousers", "trousers"], jeans: ["bottom", "jeans", "trousers"], shorts: ["bottom", "shorts", "trousers"], leggings: ["bottom", "leggings", "trousers"], tights: ["bottom", "leggings", "trousers"],
  skirt: ["bottom", "skirt", "skirt"], longskirt: ["bottom", "longskirt", "skirt"], hat: ["hat", "widehat", "hatColour"], widehat: ["hat", "widehat", "hatColour"], tophat: ["hat", "tophat", "hatColour"], witchhat: ["hat", "witchhat", "hatColour"],
  beanie: ["hat", "beanie", "hatColour"], cap: ["hat", "cap", "hatColour"], helmet: ["hat", "helmet", "hatColour"], crown: ["hat", "crown", "hatColour"], cape: ["back", "cape", "cape"], cloak: ["back", "cape", "cape"], shortcape: ["back", "shortcape", "cape"],
  boots: ["shoes", "boots", "boots"], shoes: ["shoes", "shoes", "boots"], sneakers: ["shoes", "sneakers", "boots"], trainers: ["shoes", "sneakers", "boots"], ridingboots: ["shoes", "tall", "boots"],
};
// Two words that name one thing; a colour may stand between them.
const PAIRS = [[/\b(?:riding|tall|high|knee) (\w+ )?boots\b/g, "$1ridingboots"], [/\bt shirt/g, "tee"], [/\btshirt/g, "tee"], [/\btop (\w+ )?hat\b/g, "$1tophat"], [/\b(?:witch|wizard)(?:s| s)? (\w+ )?hat\b/g, "$1witchhat"], [/\b(?:straw|wide|sun|cowboy) (\w+ )?hat\b/g, "$1widehat"], [/\b(?:woolly|wooly|wool|winter|knitted) (\w+ )?hat\b/g, "$1beanie"],
  [/\bbaseball cap\b/g, "cap"], [/\bsummer (\w+ )?dress\b/g, "$1sundress"], [/\blong (\w+ )?skirt\b/g, "$1longskirt"], [/\bshort (\w+ )?(?:cape|cloak)\b/g, "$1shortcape"], [/\bshort (\w+ )?(?=skirt|dress|jacket|coat|sleeve)/g, "$1"]];
const NAMES = { ridingboots: "riding boots", tee: "T-shirt", tophat: "top hat", witchhat: "witch hat", widehat: "wide hat", beanie: "woolly hat", sundress: "summer dress", longskirt: "long skirt", shortcape: "short cape" };
/** Who somebody is brings clothes along; what is said about the clothes themselves comes first. */
const ROLES = {
  knight: { top: "armour", hat: "helmet", shoes: "plated" }, king: { sex: "m", shoes: "tall", top: "shirt", hat: "crown", back: "cape", cape: "crimson" }, queen: { sex: "f", top: "dress", hat: "crown", back: "cape", cape: "crimson" }, witch: { sex: "f", top: "dress", hat: "witchhat", cloth: "purple" },
  wizard: { sex: "m", shoes: "shoes", top: "shirt", hat: "witchhat", back: "cape", cape: "navy", hatColour: "navy", age: 70, beard: true }, farmer: { shoes: "boots", top: "shirt", bottom: "jeans", hat: "widehat", trousers: "navy" }, sailor: { shoes: "boots", top: "sweater", hat: "beanie", cloth: "navy", hatColour: "navy" },
};
const WHO = { woman: "f", lady: "f", female: "f", girl: "f", grandmother: "f", grandma: "f", man: "m", male: "m", guy: "m", boy: "m", grandfather: "m", grandpa: "m", person: null, someone: null };
const BUILD = {
  tall: { height: 1.09 }, short: { height: 0.92 }, small: { height: 0.92 }, big: { height: 1.05, muscle: 0.75, fat: 0.4 }, huge: { height: 1.1, muscle: 0.9, fat: 0.45 }, strong: { muscle: 0.85 }, muscular: { muscle: 0.95 },
  stocky: { height: 0.96, muscle: 0.7, fat: 0.42 }, slim: { fat: 0.1, muscle: 0.25 }, slender: { fat: 0.1, muscle: 0.25 }, thin: { fat: 0.05, muscle: 0.15 }, chubby: { fat: 0.6 }, heavy: { fat: 0.6 }, round: { fat: 0.6 }, broad: { shoulder: 1.12, muscle: 0.7 },
};
const AGE = { young: 23, old: 70, elderly: 74, aged: 70, middle: 46, grandmother: 70, grandma: 70, grandfather: 70, grandpa: 70 };
const FILLER = new Set("a an the and or with in on of his her their its who has have wearing wears dressed very aged years year hair-style style long short-haired is to at".split(" "));

/** One small number from a text, the same each time. */
const seedOf = (text) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** { person, understood: [words], unknown: [words] }. `person` goes into dressPerson. */
export function personFromWords(text, { seed } = {}) {
  const plain = PAIRS.reduce((t, [from, to]) => t.replace(from, (_, between) => to.replace("$1", between || "")), String(text ?? "").toLowerCase().replace(/[-,.;!'’]/g, " ").replace(/ +/g, " "));
  const words = plain.match(/[a-z]+|\d+/g)?.slice(0, 80) || [];
  const wish = { build: {} }, understood = [], unknown = [];
  let held = [];
  const known = (w) => understood.push(w);
  words.forEach((w, i) => {
    const next = words[i + 1];
    if (/^\d+$/.test(w)) { if (+w >= 18 && +w <= 100) { wish.age = +w; known(w); } else unknown.push(w); return; }
    if (w === "no" || w === "without") { held.push("no"); return; }
    if (Object.hasOwn(WORN, w)) {
      const [place, which, slot] = WORN[w], no = held.includes("no"), colour = held.find((h) => h !== "no" && COLOURS[h]), said = held.filter((h) => h === "no" || h === "leather" || h === colour);
      if (no && place === "shoes") { unknown.push(`no ${w}`); held = []; return; }
      if (no) wish[`no ${place}`] = true; else { wish[place] = w === "hat" ? "any" : which; if (colour) wish[slot] = colour; }
      if (held.includes("leather") && place === "top") wish.leather = true;
      held.filter((h) => !said.includes(h)).forEach((h) => unknown.push(h));
      known([...said, NAMES[w] || w].join(" ")); held = [];
      return;
    }
    if (Object.hasOwn(ROLES, w)) { wish.role = ROLES[w]; known(w); return; }
    if (THINGS[w]) {
      const thing = THINGS[w], no = held.includes("no"), colour = held.find((h) => h !== "no");
      if (thing === "beard" || thing === "freckles" || thing === "stubble") wish[thing] = !no;
      if (thing === "beard" && colour && HAIR[colour]) wish.hair ??= colour;
      else if (colour) wish[thing] = colour;
      if (held.includes("leather")) wish.leather = thing === "cloth" || wish.leather;
      known([...held, w].join(" ")); held = [];
      return;
    }
    if (STYLE[w]) { wish.style = STYLE[w]; const colour = held.find((h) => HAIR[h]); if (colour) wish.hair = colour; known([...held, w].join(" ")); if (THINGS[next] !== "hair") held = []; else held = colour ? [colour] : []; return; }
    // "short hair", "short black curly hair": the hair is short, not the person.
    if (w === "short" && words.slice(i + 1, i + 4).some((n, k, list) => (THINGS[n] === "hair" || STYLE[n]) && list.slice(0, k).every((m) => HAIR[m] || STYLE[m]))) { wish.short = true; known("short hair"); return; }
    if (w === "bald") { wish.style = "crop"; unknown.push("bald (nearest: a very short crop)"); return; }
    if (w === "leather" || COLOURS[w] || HAIR[w] || EYES[w] || SKIN[w]) { held.push(w); return; }
    if (w in WHO) { if (WHO[w]) wish.sex = WHO[w]; if (AGE[w]) wish.age ??= AGE[w]; if (held[0] && !wish.skinWord) { const s = held.find((h) => SKIN[h]); if (s) { wish.skin = s; known(s); } } held = []; known(w); return; }
    if (AGE[w]) { wish.age ??= AGE[w]; known(w); return; }
    if (BUILD[w]) { Object.assign(wish.build, BUILD[w]); known(w); return; }
    if (!FILLER.has(w)) unknown.push(w);
  });
  // The role fills in what was not said.
  if (wish.hat === "any") wish.hat = wish.role?.hat || "widehat";
  for (const [k, v] of Object.entries(wish.role || {})) wish[k] ??= v;
  for (const place of ["hat", "back"]) if (wish[`no ${place}`]) delete wish[place];
  if (wish.short) wish.style = !wish.style ? "crop" : wish.style === "curls" || wish.style === "afro" ? "coils" : wish.style;
  held.filter((h) => h !== "no").forEach((h) => unknown.push(h));
  return { person: make(wish, seed ?? seedOf(words.join(" "))), understood, unknown };
}

/** The finished face to begin from: the nearest of our six in sex, age, build and colouring. */
function nearest(wish, sex, age) {
  const lightness = (c) => c[0] + c[1] + c[2], skin = wish.skin && SKIN[wish.skin];
  const far = (p) => (p.body.sex === sex ? 0 : 100) + Math.abs(p.body.age - age) / 12 + (wish.build.fat > 0.38 || wish.build.muscle > 0.7 ? -(p.body.muscle || 0) * 2 : 0)
    + (skin ? Math.abs(lightness(p.look.skin) - lightness(skin)) / 60 : 0) + (wish.style && !(p.look.hair || "").startsWith(wish.style.slice(0, 3)) ? 0.4 : 0);
  return [...PEOPLE].sort((a, b) => far(a) - far(b))[0];
}

function make(wish, seed) {
  const r = random(seed), sex = wish.sex || (wish.beard ? "m" : r() < 0.5 ? "f" : "m"), age = wish.age ?? Math.round(24 + r() * 14);
  const like = nearest(wish, sex, age), { height = 1, ...build } = wish.build, near = (k, wide) => k + (r() - 0.5) * wide;
  // Two parents: the nearest of our solved faces and another of the same sex, in a mixture of their own.
  const others = PEOPLE.filter((p) => p.body.sex === sex && p !== like && (age > 58 || p.body.age < 60)), other = others[Math.floor(r() * others.length)], share = Math.round((age > 58 ? 0.68 + 0.3 * r() : 0.4 + 0.6 * r()) * 100) / 100;
  const pass = (a, b) => (Array.isArray(a) ? a.map((v, i) => pass(v, b[i])) : a * share + b * (1 - share)), face = Object.fromEntries([...new Set([...Object.keys(like.face), ...Object.keys(other.face)])].map((k) => [k, pass(like.face[k] ?? 0, other.face[k] ?? 0)]));
  // Nobody is a copy: a few measures of the face move a little, never far from the finished one.
  for (const [k, wide] of Object.entries({ width: 0.5, jaw: 0.6, cheekbone: 0.6, noseLength: 0.5, noseWidth: 0.5, lips: 0.5, ears: 0.9, chin: 0.5, cheek: 0.6, forehead: 0.4, eyeGap: 0.25 })) face[k] = near(face[k] || 0, wide);
  const old = age > 58, hair = HAIR[wish.hair] || (old ? HAIR.silver : like.look.hairColour), style = wish.style || (sex === "f" ? ["tail", "bob", "bun"][Math.floor(r() * 3)] : SKIN[wish.skin]?.[0] < 140 ? "coils" : old || r() < 0.45 ? "swept" : "crop");
  const armoured = wish.top === "armour", cloth = COLOURS[wish.cloth] || (armoured && [120, 104, 78]) || (wish.leather ? [114, 88, 65] : Object.values(COLOURS)[Math.floor(r() * 12)]);
  // What was not said about the shoes follows the rest of the clothes.
  const armed = wish.top === "armour", shoes = wish.shoes || (armed ? "plated" : ["dress", "coat"].includes(wish.top) || /skirt/.test(wish.bottom) ? "shoes" : ["tee", "sundress"].includes(wish.top) || ["jeans", "shorts", "leggings"].includes(wish.bottom) ? "sneakers" : "boots");
  const own = { sneakers: [COLOURS.blue, COLOURS.crimson, COLOURS.teal, COLOURS.grey, COLOURS.navy, COLOURS.mustard], shoes: [[84, 50, 34], [52, 40, 36], [96, 44, 38]], tall: [[84, 58, 40], [54, 44, 40]] }[shoes];
  const look = {
    skin: SKIN[wish.skin] || (!old && !wish.skin && ["blond", "blonde", "fair", "golden", "red", "ginger", "auburn"].includes(wish.hair) && like.look.skin[0] < 190 ? SKIN.fair : like.look.skin), hair: style, hairColour: hair, brows: hair.map((v) => v * (hair[0] > 150 ? 0.88 : 0.95)), iris: EYES[wish.eyes] || like.look.iris,
    cloth, trousers: COLOURS[wish.trousers] || (wish.bottom === "jeans" ? [62, 80, 116] : [86, 76, 58]), boots: COLOURS[wish.boots] || (own ? own[seed % own.length] : like.look.boots), shoes, soles: like.look.soles, leather: !!wish.leather,
    ...Object.fromEntries([["top", wish.top], ["bottom", wish.bottom], ["hat", wish.hat], ["back", wish.back]].filter(([, v]) => v)),
    ...Object.fromEntries(["skirt", "hatColour", "cape", "metal"].filter((k) => COLOURS[wish[k]]).map((k) => [k, COLOURS[wish[k]]])),
    lashes: sex === "f", beard: !!(wish.beard ?? (sex === "m" && old && r() < 0.5)), stubble: sex === "m" && !wish.beard ? (wish.stubble ? 0.6 : 0.15) : 0, freckles: wish.freckles ? 1 : 0,
  };
  if (sex === "f") { look.beard = false; look.stubble = 0; }
  if (like.look.lips) look.lips = like.look.lips;
  return { name: `person-${seed.toString(36)}`, like: like.name, mix: [other.name, share], body: { ...like.body, sex, age, height: (sex === "f" ? 1.68 : 1.78) * height * near(1, 0.03), ...build }, face, look };
}
