// The recipe of a painted person: one thing per line, `word: #colour, style, style`. A word it does not know gets
// a plain sentence and is left out, never a crash. The same recipe always gives the same picture.
export const WORDS = {      // word: [usual colour, usual style, other styles, may stand beside them]
  build: [null, "normal", ["slim", "stout", "strong"]], mood: [null, "calm", ["glad", "kind", "keen", "stern", "joy"]],
  skin: ["#e8b18a"], eyes: ["#4f6b3a", null, [], ["lashes", "glasses", "freckles"]], nose: [null, "small", ["round", "broad", "long"]],
  hair: ["#6b4326", "short", ["messy", "bun", "none"]], beard: [null, null, ["full", "moustache"]],
  top: ["#5f8f8a", "long", ["rolled", "bare"], ["wrap"]], legs: ["#5b5478", "long", ["short", "skirt"]],
  apron: [null, null, [], ["patch"]], belt: [null, null, ["sash"]], scarf: [null, null, ["neck", "tails", "shawl"]],
  hat: [null, null, ["toque", "hood", "cap"]], shoes: ["#6e4630", "boots", ["low", "wraps"]],
  item: [null, null, ["peel", "sword", "stick", "hammer", "pinwheel"]], other: [null, "hip", ["sign", "open", "basket"]],
};

// Painted by hand (touch.js): `paint: near leg/shoes/0, #c8433a` fills a form; with a size, the form's box and points it is a line of the brush.
function readPaint([on, colour, size, box, ...line]) {
  const pair = (t) => t.split(" ").map(Number), fine = (list, n) => list.length === n && list.every((v) => Number.isFinite(v) && Math.abs(v) < 5000);
  if (!/^[a-z ]{3,20}(\/[a-z]{3,10}\/\d{1,2})?$/.test(on || "") || !/^#[0-9a-f]{6}$/i.test(colour || "")) return null;
  if (size === undefined) return { on, fill: colour.toLowerCase() };
  const one = { on, colour: colour.toLowerCase(), size: Number(size), box: pair(box || ""), line: line.map(pair) };
  return one.size >= 2 && one.size <= 120 && fine(one.box, 4) && line.length > 0 && line.length <= 300 && one.line.every((p) => fine(p, 2)) ? one : null;
}
const writePaint = (one) => `paint: ${[one.on, one.fill || one.colour, ...(one.fill ? [] : [one.size, one.box.join(" "), ...one.line.map((p) => p.join(" "))])].join(", ")}`;

export function readRecipe(text) {
  const r = { who: "somebody", age: 30, seed: 1, paint: [], warnings: [] };
  for (const [word, [colour, style]] of Object.entries(WORDS)) r[word] = { colour, style, with: [], on: false };
  text.split("\n").forEach((line, i) => {
    if (!line.trim()) return;
    const say = (t) => r.warnings.push(`line ${i + 1}: ${t}`), at = line.indexOf(":");
    if (at < 0) return say(`"${line.trim()}" has no "word:" in front`);
    const word = line.slice(0, at).trim(), parts = line.slice(at + 1).split(",").map((p) => p.trim()).filter(Boolean);
    if (word === "who") { r.who = parts.join(" ").slice(0, 60) || r.who; return; }
    if (word === "paint") { const one = readPaint(parts); if (one && r.paint.length < 400) r.paint.push(one); else say(one ? "more than 400 times painted by hand" : "this paint is not understood"); return; }
    if (word === "age" || word === "seed") {
      const n = Number(parts[0]), [lo, hi] = word === "age" ? [4, 95] : [0, 99999];
      if (!Number.isFinite(n)) return say(`${word} needs a number`);
      r[word] = Math.min(hi, Math.max(lo, Math.round(n)));
      if (r[word] !== n) say(`${word} ${n} became ${r[word]}`);
      return;
    }
    if (!Object.hasOwn(WORDS, word)) return say(`"${word}" is not a word of the recipe`);
    const [, usual, styles = [], beside = []] = WORDS[word], it = r[word]; it.on = true;
    for (const p of parts) {
      if (/^#[0-9a-f]{6}$/i.test(p)) it.colour = p.toLowerCase();
      else if (p === usual || styles.includes(p)) it.style = p;
      else if (beside.includes(p)) it.with.push(p);
      else say(`"${p}" is not known for ${word}`);
    }
  });
  return r;
}

/** The recipe as text again; readRecipe(writeRecipe(r)) says the same as r. */
export function writeRecipe(r) {
  const lines = [`who: ${r.who}`, `age: ${r.age}`];
  if (r.seed !== 1) lines.push(`seed: ${r.seed}`);
  for (const [word, [, usual]] of Object.entries(WORDS)) {
    const it = r[word], parts = [it.colour, it.style, ...it.with].filter(Boolean);
    if (it.on || (parts.length && (it.style !== usual || it.with.length))) lines.push(`${word}: ${parts.join(", ")}`);
  }
  return [...lines, ...(r.paint || []).map(writePaint)].join("\n");
}
