// A recipe -> the groups it splits into. Pure: names only, no shapes, no page.

export const LEVELS = ["simple", "balanced", "detailed"];

const both = (...names) => names.flatMap((n) => [`${n}_l`, `${n}_r`]);
const HEAD = ["head", "eye_l", "eye_r", "mouth"];
const HEADWEAR = ["helm", "crest", "brim", "hat_top", "hair_top", "antenna", "tip"];
// A body is one torso, or chest and hips in two halves each. Whichever it has, it is one body.
export const TRUNK = ["torso", "chest_l", "chest_r", "hips_l", "hips_r"];
export const BODY = [...TRUNK, "belt"];
const ARMS = both("arm", "fore", "hand");
const LEGS = both("leg", "shin", "boot");
const HELD = ["staff", "orb", "sword", "shield", "tool"];
const BACK = ["cape", "hair"];
const side = (s) => [`arm_${s}`, `fore_${s}`, `hand_${s}`];
const leg = (s) => [`leg_${s}`, `shin_${s}`, `boot_${s}`];

// [label, the part names it takes]. Gear also takes every name no other group knows.
const TABLES = {
  simple: [["Head", [...HEAD, ...HEADWEAR]], ["Body", BODY], ["Arms", ARMS], ["Legs", LEGS], ["Gear", [...HELD, ...BACK]]],
  balanced: [["Head", HEAD], ["Headwear", HEADWEAR], ["Body", BODY], ["Left arm", side("l")], ["Right arm", side("r")],
    ["Left leg", leg("l")], ["Right leg", leg("r")], ["Cape or hair", BACK], ["Held item", HELD], ["Gear", []]],
};

export const slug = (text) => String(text).toLowerCase().replace(/[^a-z0-9_]+/g, "-").replace(/^-+|-+$/g, "") || "part";
const cap = (name) => name[0].toUpperCase() + name.slice(1).replace(/_/g, " ");

/** The part names of a recipe, once each, in recipe order. Cuts are not parts. */
export const partNames = (recipe) => [...new Set((recipe.parts || []).filter((p) => !p.cut).map((p) => p.name))];

/** A hero has a body and a head; anything else splits by name. */
export const isHero = (recipe) => {
  const names = partNames(recipe);
  return names.includes("head") && names.some((n) => TRUNK.includes(n));
};

// Ids must differ even when two labels read the same.
function numbered(groups) {
  const seen = new Set();
  return groups.map(({ label, names }) => {
    let id = slug(label);
    for (let n = 2; seen.has(id); n += 1) id = `${slug(label)}-${n}`;
    seen.add(id);
    return { id, label, names };
  });
}

/** [{ id, label, names }] for "simple", "balanced" or "detailed". Empty groups are left out. */
export function groupsOf(recipe, level = "balanced") {
  const names = partNames(recipe);
  if (level === "detailed" || !isHero(recipe)) return numbered(names.map((n) => ({ label: cap(n), names: [n] })));
  const table = TABLES[level] || TABLES.balanced;
  const home = (name) => (table.find(([, list]) => list.includes(name)) || ["Gear"])[0];
  return numbered(table.map(([label]) => ({ label, names: names.filter((n) => home(n) === label) }))
    .filter((g) => g.names.length));
}

const WORDS = {
  head: HEAD, hands: both("hand"), arms: ARMS, legs: LEGS, boots: both("boot"), body: BODY, belt: ["belt"],
  torso: TRUNK, chest: ["chest_l", "chest_r"], hips: ["hips_l", "hips_r"],
  cape: ["cape"], sword: ["sword"], shield: ["shield"], tool: ["tool"], hat: ["brim", "hat_top"], helmet: ["helm", "crest"], staff: ["staff", "orb"],
};

/**
 * "head, hands" -> those groups and one group "Rest".
 * Also returns `unknown` (words it does not know) and `missing` (known, but this hero has none).
 * A part named by two words goes to the smaller one: "arms, hands" keeps the hands apart.
 */
export function groupsFromWords(recipe, text) {
  const names = partNames(recipe), unknown = [], missing = [], asked = [];
  for (const word of new Set(String(text ?? "").toLowerCase().split(/[^a-z0-9_]+/))) {
    if (!word || word === "and") continue;
    const set = (Object.hasOwn(WORDS, word) && WORDS[word]) || (names.includes(word) ? [word] : null);
    if (!set) unknown.push(word);
    else if (!set.some((n) => names.includes(n))) missing.push(word);
    else asked.push({ word, set });
  }
  const bySize = [...asked].sort((a, b) => a.set.length - b.set.length);
  const owner = new Map(names.map((n) => [n, bySize.find((a) => a.set.includes(n))]));
  const groups = asked.map((a) => ({ label: cap(a.word), names: names.filter((n) => owner.get(n) === a) }));
  groups.push({ label: "Rest", names: names.filter((n) => !owner.get(n)) });
  return { groups: numbered(groups.filter((g) => g.names.length)), unknown, missing };
}
