// The build: one plain object that holds every choice of the four steps, from words to colours.
// It is what the page keeps and what an AI may send. Numbers are how far from what the words
// say, -1 to 1; null means as the words say. Going back a step loses nothing.
import { personFromWords } from "./person-words.js";
import { TOPS, BOTTOMS, HATS, BACKS, cutOf } from "./cut-table.js";
import { SHOES, shoeOf } from "./shoe-form.js";
import { COLOUR as HAT_COLOUR } from "./shell-hats.js";

const slider = (label, low = -1, high = 1, step = 0.05, unit = "") => ({ label, low, high, step, unit });

/** What can be moved in each step, in the order the page shows it. */
export const SLIDERS = {
  block: {
    height: slider("Height", 145, 205, 1, " cm"), head: slider("Head size"), shoulder: slider("Shoulders"), muscle: slider("Muscle"), fat: slider("Belly"),
    hip: slider("Hips"), legs: slider("Legs"), hands: slider("Hands"), feet: slider("Feet"),
  },
  sculpt: {
    age: slider("Age", 18, 90, 1), width: slider("Face width"), jaw: slider("Jaw"), chin: slider("Chin"), cheekbone: slider("Cheekbones"), noseLength: slider("Nose length"),
    noseWidth: slider("Nose width"), eyeSize: slider("Eyes"), lips: slider("Lips"), ears: slider("Ears"),
  },
  paint: { worn: slider("Worn", 0, 1), dirt: slider("Dirt", 0, 1) },
};
export const HAIR = { crop: "Short", coils: "Short curls", swept: "Swept", bob: "Bob", tail: "Ponytail", bun: "Bun", curls: "Curls", afro: "Afro" };
const names = (table) => Object.fromEntries(Object.entries(table).map(([k, v]) => [k, v.label]));
/** What is chosen from a list in the Sculpt step. */
export const CHOICES = { hair: { label: "Hair", list: HAIR }, top: { label: "Top", list: names(TOPS) }, bottom: { label: "Legs", list: names(BOTTOMS) }, hat: { label: "Hat", list: HATS }, back: { label: "Cape", list: BACKS }, shoes: { label: "Shoes", list: names(SHOES) } };
export const COLOURS = { skin: "Skin", hair: "Hair", eyes: "Eyes", jacket: "Top", trousers: "Legs", boots: "Shoes", metal: "Armour", hat: "Hat", cape: "Cape" };
/** triangles: of the body; hair: its share of detail; size: of the saved pictures. */
export const NETS = {
  phone: { label: "Phone", triangles: 6000, hair: 0.4, size: 512 }, game: { label: "Game", triangles: 12000, hair: 0.4, size: 1024 }, close: { label: "Close up", triangles: 32000, hair: 1, size: 1024 },
};
export const FIRST_WORDS = "a young woman with red hair in a bun and a green jacket";

const zeros = (group) => Object.fromEntries(Object.entries(SLIDERS[group]).map(([k, s]) => [k, s.unit || s.low > 0 ? null : 0]));
const toHex = (c) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export const newBuild = (words = FIRST_WORDS) => ({
  sculptBuild: 1, words, block: zeros("block"), sculpt: { ...zeros("sculpt"), ...Object.fromEntries(Object.keys(CHOICES).map((k) => [k, null])), beard: null, freckles: null }, net: "game",
  paint: { ...Object.fromEntries(Object.keys(COLOURS).map((k) => [k, null])), leather: null, worn: 0, dirt: 0 },
});

/** { build, problems }: anything handed in becomes a sound build; what was wrong is said. */
export function checkBuild(raw) {
  const build = newBuild(), problems = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { build, problems: raw === undefined ? [] : ["a build is an object like {\"words\": \"a tall man\"}"] };
  if (typeof raw.words === "string" && raw.words.trim()) build.words = raw.words.trim().slice(0, 300);
  if (raw.net !== undefined) { if (Object.hasOwn(NETS, raw.net)) build.net = raw.net; else problems.push(`"net" is one of ${Object.keys(NETS).join(", ")}`); }
  for (const group of ["block", "sculpt", "paint"]) {
    const given = raw[group];
    if (given === undefined) continue;
    if (!given || typeof given !== "object") { problems.push(`"${group}" is an object`); continue; }
    for (const [key, value] of Object.entries(given)) {
      const s = Object.hasOwn(SLIDERS[group], key) ? SLIDERS[group][key] : null, name = `"${group}.${key}"`;
      if (value === null && Object.hasOwn(build[group], key)) build[group][key] = s && !s.unit && s.low <= 0 ? 0 : null;
      else if (s) { if (Number.isFinite(value)) { build[group][key] = Math.min(s.high, Math.max(s.low, value)); if (build[group][key] !== value) problems.push(`${name} goes from ${s.low} to ${s.high}`); } else problems.push(`${name} is a number`); }
      else if (group === "paint" && Object.hasOwn(COLOURS, key)) { if (/^#[0-9a-f]{6}$/i.test(value)) build.paint[key] = value.toLowerCase(); else problems.push(`${name} is a colour like "#8a5a3c"`); }
      else if (group === "sculpt" && Object.hasOwn(CHOICES, key)) { if (Object.hasOwn(CHOICES[key].list, value)) build.sculpt[key] = value; else problems.push(`${name} is one of ${Object.keys(CHOICES[key].list).join(", ")}`); }
      else if (["beard", "freckles", "leather"].includes(key) && Object.hasOwn(build[group], key)) { if (typeof value === "boolean") build[group][key] = value; else problems.push(`${name} is true or false`); }
      else problems.push(`${name} is not known`);
    }
  }
  return { build, problems };
}

/** { who, understood, unknown, shown }: the person to make, and what each control stands at. */
export function personOf(build) {
  const { person, understood, unknown } = personFromWords(build.words), { block: b, sculpt: s, paint: p } = build, B = person.body, L = person.look;
  const near = (v, low, high) => Math.min(high, Math.max(low, v));
  const body = {
    ...B, age: s.age ?? B.age, height: b.height ? b.height / 100 : B.height, heads: near((B.heads ?? 6) - 0.45 * b.head, 5, 7), shoulder: (B.shoulder ?? 1) * (1 + 0.14 * b.shoulder), hip: (B.hip ?? 1) * (1 + 0.12 * b.hip),
    muscle: near((B.muscle ?? 0.3) + 0.4 * b.muscle, 0, 1), fat: near((B.fat ?? 0.25) + 0.35 * b.fat, 0, 0.8), limb: (B.limb ?? 1) * (1 + 0.05 * b.legs), hands: (B.hands ?? 1) * (1 + 0.15 * b.hands), feet: (B.feet ?? 1) * (1 + 0.15 * b.feet),
  };
  const face = { ...person.face };
  for (const k of ["width", "jaw", "chin", "cheekbone", "noseLength", "noseWidth", "eyeSize", "lips", "ears"]) if (s[k]) face[k] = near((face[k] || 0) + 0.8 * s[k], -2, 2);
  const hairColour = p.hair ? toRgb(p.hair) : L.hairColour, woman = body.sex === "f";
  const look = {
    ...L, hair: s.hair || L.hair, hairColour, brows: p.hair ? hairColour.map((v) => v * 0.9) : L.brows, beard: !woman && (s.beard ?? L.beard), freckles: s.freckles === null ? L.freckles : Number(s.freckles),
    skin: p.skin ? toRgb(p.skin) : L.skin, iris: p.eyes ? toRgb(p.eyes) : L.iris, cloth: p.jacket ? toRgb(p.jacket) : L.cloth, trousers: p.trousers ? toRgb(p.trousers) : L.trousers, boots: p.boots ? toRgb(p.boots) : L.boots,
    leather: p.leather ?? L.leather, worn: p.worn, dirt: p.dirt, ...Object.fromEntries(Object.keys(CHOICES).filter((k) => k !== "hair").filter((k) => s[k] || L[k]).map((k) => [k, s[k] || L[k]])),
  };
  const cut = cutOf(look), skirted = cut.tail === "skirt" || cut.tail === "longskirt";
  // The colour of the legs is the skirt's own where one is worn.
  if (skirted) { look.skirt = p.trousers ? toRgb(p.trousers) : L.skirt || L.trousers; look.trousers = L.trousers; }
  for (const [k, slot] of [["metal", "metal"], ["hat", "hatColour"], ["cape", "cape"]]) if (p[k]) look[slot] = toRgb(p[k]);
  const shown = { height: Math.round(body.height * 100), age: body.age, hair: look.hair, beard: look.beard, freckles: !!look.freckles, leather: !!look.leather, woman, skin: toHex(look.skin), hairColour: toHex(look.hairColour), eyes: toHex(look.iris), jacket: toHex(look.cloth), trousers: toHex(skirted ? look.skirt : look.trousers), boots: toHex(look.boots),
    top: cut.top, bottom: cut.bottom, hat: cut.hat, back: cut.back, shoes: shoeOf(look), metal: toHex(look.metal || [150, 152, 158]), hatColour: toHex(look.hatColour || HAT_COLOUR[cut.hat] || [128, 128, 128]), cape: toHex(look.cape || [122, 38, 42]),
    // Colours of things that are not worn need no button; nor do legs a long dress hides.
    unseen: [cut.torso?.plates ? null : "metal", cut.hat === "none" ? "hat" : null, cut.back === "none" ? "cape" : null, cut.top === "coat" || cut.top === "jacket" || cut.bottom === "trousers" ? null : "leather"].filter(Boolean) };
  return { who: { ...person, body, face, look }, understood, unknown, shown };
}
