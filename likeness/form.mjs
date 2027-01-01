// The form of a figure that is made after a picture. An eye fills it in, by looking; code checks it and says what it lacks.
// Heights are shares of his own height (0 the ground, 1 the crown), widths are metres on a person of 1.80 m.
export const BUILDS = ["man", "woman", "sturdy", "broad"];
const COLOUR = /^#[0-9a-f]{6}$/i;
const share = [0, 1.05], metres = [0.02, 0.6];
// Every word a piece may use: a list of words, a range, "colour", "flag", "text".
const PIECE = {
  kind: "text", cut: "text", from: share, to: share, width: metres, deep: metres, sleeve: [0.2, 2], sleeveWidth: [0.03, 0.3], slit: [0, 0.3], turns: [1, 6], tails: [0, 4],
  colour: "colour", dark: "colour", light: "colour", lining: "colour", trim: "colour", strap: "colour", buckle: "colour", sole: "colour", caps: "flag",
  material: ["wool", "linen", "silk", "leather", "canvas", "metal", "wood"], pattern: ["plain", "checks", "facets", "turns"], guess: "guess", note: "text",
};
const PARTS = {
  // How he differs from our ready body: shoulders in metres to each side, the rest as shares of the usual.
  figure: { shoulders: [-0.06, 0.06], drop: [0, 0.06], waist: [0.75, 1.25], stance: [-0.05, 0.05], arms: [0.7, 1.3], legs: [0.7, 1.3], reach: [0.85, 1.2], hands: [0.8, 1.35], guess: "guess" },
  head: { size: [0.7, 1.5], wide: [0.8, 1.4], guess: "guess" }, skin: { colour: "colour", shade: "colour", guess: "guess" },
  face: { brows: ["thin", "normal", "thick"], frown: [-1, 2], eyes: "colour", mood: ["calm", "glad", "stern"], nose: ["small", "normal", "broad"], ears: ["normal", "big"], guess: "guess" },
  hair: { kind: "text", colour: "colour", guess: "guess" }, beard: { kind: "text", to: share, colour: "colour", moustache: "flag", guess: "guess" }, pose: { arms: [0, 60], turn: [-20, 90], guess: "guess" },
};
const TOP = ["likeness", "name", "views", "build", "height", "clothes", "hands", ...Object.keys(PARTS)];
// From the inside out: what has a higher number is worn over what has a lower one.
export const LAYER = { "leg wraps": 0, trousers: 1, "arm wraps": 1, gloves: 1, boots: 2, coat: 3, "front cloth": 4, belt: 5, backpack: 6 };

const plain = (o) => o && typeof o === "object" && !Array.isArray(o);
function checkWords(what, got, words, problems) {
  for (const [word, v] of Object.entries(got)) {
    const rule = words[word], say = (t) => problems.push(`${what}: "${word}" ${t}.`);
    if (!rule) say("is not a word of the form");
    else if (rule === "colour") { if (!COLOUR.test(v)) say("is a colour and is written #rrggbb"); }
    else if (rule === "flag") { if (typeof v !== "boolean") say("is true or false"); }
    else if (rule === "text") { if (typeof v !== "string" || !v || v.length > 200) say("is a short text"); }
    else if (rule === "guess") { if (v !== true && !(Array.isArray(v) && v.length && v.every((n) => Object.hasOwn(got, n) && n !== "guess"))) say(`is true, or a list of words that stand in this part${Array.isArray(v) ? `; got ${v.join(", ")}` : ""}`); }
    else if (typeof rule[0] === "number") { if (!Number.isFinite(v) || v < rule[0] || v > rule[1]) say(`is a number from ${rule[0]} to ${rule[1]}`); }
    else if (!rule.includes(v)) say(`is one of ${rule.join(", ")}`);
  }
}

/** { problems, missing, guesses, notes }, all plain sentences. wardrobe: { kind: [cuts] }, as WARDROBE in wardrobe.mjs. */
export function checkForm(form, { wardrobe = null } = {}) {
  const problems = [], missing = [], guesses = [], notes = [];
  if (!plain(form) || form.likeness !== 1) return { problems: ['This is no form of a figure: it begins with "likeness": 1.'], missing, guesses, notes };
  for (const word of Object.keys(form)) if (!TOP.includes(word)) problems.push(`The form: "${word}" is not a word of the form.`);
  if (!/^[a-z][a-z0-9-]{1,30}$/.test(form.name || "")) problems.push("The form: \"name\" is a short word in small letters.");
  if (!BUILDS.includes(form.build)) problems.push(`The form: build "${form.build}" is not there; our bodies are ${BUILDS.join(", ")}.`);
  if (!(form.height >= 1.2 && form.height <= 2.4)) problems.push("The form: \"height\" is a number of metres from 1.2 to 2.4.");
  const guessed = (what, got) => { if (got.guess === true) guesses.push(`${what}: all of it is a guess.`); else if (Array.isArray(got.guess)) guesses.push(`${what}: ${got.guess.join(", ")} is a guess.`); if (typeof got.note === "string") notes.push(`${what}: ${got.note}.`); };
  for (const [name, words] of Object.entries(PARTS)) {
    const got = form[name];
    if (got === undefined) { if (["skin", "face", "head"].includes(name)) problems.push(`The form: "${name}" is missing.`); continue; }
    if (!plain(got)) { problems.push(`The form: "${name}" holds words with their values.`); continue; }
    checkWords(name, got, words, problems); guessed(name, got);
  }
  const lacks = (kind, cut) => {
    if (!wardrobe) return;
    if (!Object.hasOwn(wardrobe, kind)) missing.push(`The wardrobe has no "${kind}" yet.`);
    else if (cut !== undefined && !wardrobe[kind].includes(cut)) missing.push(`The wardrobe has "${kind}", but not cut "${cut}" yet: it has ${wardrobe[kind].join(", ") || "one cut only"}.`);
  };
  if (!Array.isArray(form.clothes) || !form.clothes.every((c) => plain(c) && typeof c.kind === "string")) problems.push("The form: \"clothes\" is a list of pieces, each with a \"kind\".");
  else {
    let over = null;
    for (const c of form.clothes) {
      checkWords(c.kind, c, PIECE, problems); guessed(c.kind, c); lacks(c.kind, c.cut);
      if (!COLOUR.test(c.colour || "")) problems.push(`${c.kind}: "colour" is missing.`);
      if (c.to !== undefined && c.from !== undefined && c.to >= c.from) problems.push(`${c.kind}: "to" lies below "from"; heights count from the ground.`);
      const own = LAYER[c.kind];
      if (own && over && own < LAYER[over]) problems.push(`The form: "${over}" is worn over "${c.kind}", so it comes after it.`);
      if (own && (!over || own >= LAYER[over])) over = c.kind;
    }
  }
  for (const part of ["hair", "beard"]) if (plain(form[part])) lacks(`${part}: ${form[part].kind}`);
  if (!Array.isArray(form.hands)) problems.push("The form: \"hands\" is a list; empty when he holds nothing.");
  else for (const thing of form.hands) { if (!plain(thing) || typeof thing.kind !== "string") problems.push("The form: a thing in the hands has a \"kind\"."); else lacks(thing.kind); }
  return { problems, missing, guesses, notes };
}
