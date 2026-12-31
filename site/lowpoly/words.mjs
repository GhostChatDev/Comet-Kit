// Plain words to a low-poly person: who it is picks one of our own people, then colours, things put on or
// taken away change it. Says what it understood and what it left out.
import { byName } from "./library.mjs";

export const HUES = {
  red: "#a8362c", blue: "#3a6692", green: "#4f7a45", black: "#2b2a2e", white: "#e6e2d6", grey: "#7d8087", gray: "#7d8087",
  brown: "#7a4a2c", purple: "#6c4686", violet: "#6c4686", pink: "#c96f8d", orange: "#cc7430", yellow: "#dcb23e",
  gold: "#d09a44", golden: "#d09a44", teal: "#2f7d7a", cream: "#e8dcc0", silver: "#b9c0c8", blonde: "#d8b25a", ginger: "#b85a26",
};

const WHO = {
  wizard: "frost_wizard", mage: "frost_wizard", sorcerer: "frost_wizard", witch: "grey_witch", sorceress: "grey_witch",
  sage: "old_sage", elder: "old_sage", monk: "brown_monk", priest: "brown_monk", rogue: "ember_rogue", thief: "ember_rogue",
  hunter: "shade_hunter", assassin: "shade_hunter", ninja: "night_ninja", ronin: "ronin", samurai: "ronin",
  knight: "white_guard", guard: "white_guard", paladin: "white_guard", ranger: "silver_ranger", archer: "silver_ranger",
  soldier: "grey_soldier", enchanter: "rune_mage", runemage: "rune_mage", fighter: "dojo_fighter", boxer: "dojo_fighter",
  elf: "blue_elf", swordsman: "young_blade", swordswoman: "young_blade", hero: "young_blade", warrior: "young_blade",
  sellsword: "cloak_sellsword", mercenary: "cloak_sellsword", navigator: "compass_wizard", compass: "compass_wizard", viking: "red_viking", norseman: "red_viking",
};
const PARTS = { hat: "hat", hood: "hat", hair: "hair", beard: "beard", eyes: "eyes", skin: "skin", boots: "boots", trousers: "legs", pants: "legs", legs: "legs", belt: "belt", cape: "cape", cloak: "cape", scarf: "scarf", coat: "outfit", robe: "outfit", dress: "outfit", shirt: "outfit", clothes: "outfit", armour: "outfit", armor: "outfit" };
const FILLER = "old young a an the with and in of on who has wearing holding holds wears person character 3d low poly lowpoly make me".split(" ");

/** The colour of most of a person's clothes. */
export const mainColour = (r) => r.coat?.colour ?? r.shirt;

/** Every place in the recipe that has the colour `from` gets `to`. */
function repaint(node, from, to) {
  if (Array.isArray(node)) return node.map((v) => repaint(v, from, to));
  if (node && typeof node === "object") return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, repaint(v, from, to)]));
  return node === from ? to : node;
}

/** A recipe with one thing changed: what is "hat", "hood", "hair", "beard", "sword", "staff" ... */
export function wear(r, what, hex) {
  const next = structuredClone(r), gear = (type) => (next.gear || []).filter((g) => g.type !== type);
  if (what === "outfit") return repaint(next, mainColour(r), hex);
  if (what === "skin") next.skin = hex;
  else if (what === "eyes") next.face = { ...next.face, eyes: hex, ...(next.face?.shadow ? { glow: hex } : {}) };
  else if (what === "hair") next.hair = { style: "short", ...next.hair, colour: hex };
  else if (what === "beard") next.beard = { style: "short", ...next.beard, colour: hex };
  else if (what === "boots") next.boots = { ...next.boots, colour: hex };
  else if (what === "legs") next.legs = { ...next.legs, colour: hex };
  else if (what === "belt") next.belt = { ...next.belt, colour: hex };
  else if (what === "cape") next.cape = { ...next.cape, colour: hex };
  else if (what === "scarf") next.scarf = { ...next.scarf, colour: hex };
  else if (what === "hat") next.hat = { type: "witch", ...next.hat, colour: hex };
  else if (what === "no hat") delete next.hat;
  else if (what === "hood") next.hat = { type: "hood", colour: hex ?? mainColour(r) };
  else if (what === "mask") next.face = { ...next.face, mask: hex ?? "#2b2a2e" };
  else if (what === "no mask") delete next.face?.mask;
  else if (what === "no beard") delete next.beard;
  else if (what === "no hair") delete next.hair;
  else if (what === "no cape") delete next.cape;
  else if (what === "no scarf") delete next.scarf;
  else if (what === "empty hands") next.gear = [];
  else if (what === "sword") next.gear = [...gear("staff").filter((g) => g.type !== "sword"), { type: "sword", at: "hand", side: -1, ...(hex ? { steel: hex } : {}) }];
  else if (what === "staff") next.gear = [...gear("sword").filter((g) => g.type !== "staff"), { type: "staff", side: -1, head: "crystal", colour: hex ?? "#5cc8f0" }];
  else if (what === "orbs") next.gear = [...gear("orbs"), { type: "orbs", colour: hex ?? "#3f9cf0" }];
  else if (what === "no sword" || what === "no staff" || what === "no orbs") next.gear = gear(what.slice(3));
  return next;
}

/** { recipe, understood, leftOut } for typed words. */
export function fromWords(text) {
  const words = String(text ?? "").toLowerCase().replace(/rune[ -]mage/g, "runemage").match(/[a-z0-9]+/g)?.slice(0, 40) ?? [];
  const understood = [], leftOut = [], changes = [];
  let who = null, hue = null, no = false;
  const drop = () => { if (hue) changes.push(["outfit", hue]); hue = null; };
  for (const word of words) {
    if (word === "no" || word === "without") { no = true; continue; }
    if (Object.hasOwn(HUES, word)) { drop(); hue = word; continue; }
    if (Object.hasOwn(WHO, word)) {
      drop(); // "red witch": the colour is the clothes'
      if (!who) { who = WHO[word]; understood.push(word); } else leftOut.push(word);
    } else if (["woman", "female", "girl", "lady"].includes(word)) changes.push(["female", true]);
    else if (["man", "male", "boy"].includes(word)) changes.push(["female", false]);
    else if (["big", "broad", "strong"].includes(word)) changes.push(["broad", 1.16]);
    else if (["slim", "thin"].includes(word)) changes.push(["broad", 0.9]);
    else if (["sword", "staff", "orbs", "mask", "hood", "hat", "beard", "cape", "scarf"].includes(word) && !(PARTS[word] && hue && ["hat", "beard", "cape", "scarf"].includes(word))) {
      changes.push([no ? `no ${word === "hood" ? "hat" : word}` : word, hue]);
      hue = null;
    } else if (Object.hasOwn(PARTS, word) && (hue || no)) {
      changes.push([no ? `no ${PARTS[word]}` : PARTS[word], hue]);
      hue = null;
    } else if (!FILLER.includes(word)) leftOut.push(word);
    else continue;
    no = false;
  }
  drop();
  let recipe = structuredClone(byName(who ?? "young_blade"));
  for (const [what, value] of changes) {
    if (what === "female" || what === "broad") {
      recipe[what] = value;
      if (what === "female" && value) delete recipe.beard;
      understood.push(what === "female" ? (value ? "woman" : "man") : value > 1 ? "big" : "slim");
      continue;
    }
    const hex = value ? HUES[value] : undefined, name = `${value ? `${value} ` : ""}${what}`;
    if (what.startsWith("no ") && !["no hat", "no beard", "no hair", "no cape", "no scarf", "no mask", "no sword", "no staff", "no orbs"].includes(what)) { leftOut.push(name); continue; }
    recipe = wear(recipe, what, ["hat", "hair", "beard", "cape", "scarf", "outfit", "boots", "legs", "belt", "eyes", "skin"].includes(what) ? hex ?? mainColour(recipe) : hex);
    understood.push(name);
  }
  if (!who && !understood.length) return { recipe: null, understood, leftOut };
  if (changes.length) recipe = { ...recipe, name: understood.join("_").replace(/[^a-z0-9]+/g, "_").slice(0, 40), title: understood.join(" ") };
  return { recipe, understood, leftOut };
}
