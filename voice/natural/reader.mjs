// Written words to the sounds the natural voices know (the letters of Misaki, near IPA). Numbers, prices and dates are read by our
// own math/normal.mjs. Each word is looked up in the word list, then without its ending, then read by our own spelling rules.
import { spoken } from "../math/normal.mjs";
import { letter, say } from "../math/say.mjs";

const OURS = { i: "i", I: "ɪ", e: "A", E: "ɛ", a: "æ", A: "ɑ", c: "ɔ", o: "O", U: "ʊ", u: "u", V: "ʌ", "@": "ə", Y: "I", W: "W", O: "Y", g: "ɡ", r: "ɹ", C: "ʧ", J: "ʤ", T: "θ", D: "ð", S: "ʃ", Z: "ʒ", N: "ŋ", "'": "ˈ", ",": "ˌ" };
/** Our own sound letters as the model's. R is a whole vowel: bird with weight, butter without. */
export const turned = (ours, british = false) => { let weight = ""; return [...ours].map((c) => { if (c === "'" || c === ",") weight = c; if (c === "R") { const r = weight ? (british ? "ɜː" : "ɜɹ") : british ? "ə" : "əɹ"; weight = ""; return r; } if ("iIeEaAcoUuV@YWO".includes(c)) weight = ""; return c === "o" && british ? "Q" : OURS[c] ?? c; }).join(""); };

/** The word list as it is kept: "word sounds" on a line, and "word|VERB sounds" where a word is spoken in two ways. */
export const wordList = (text) => new Map(text.split("\n").filter(Boolean).map((l) => { const at = l.indexOf(" "); return [l.slice(0, at), l.slice(at + 1)]; }));

const silent = (s) => /[ptkfθ]$/.test(s), hiss = (s) => /[szʃʒʧʤ]$/.test(s);
const withS = (s) => s + (hiss(s) ? "ᵻz" : silent(s) ? "s" : "z"), withEd = (s) => s + (/[td]$/.test(s) ? "ᵻd" : silent(s) || /[sʃʧ]$/.test(s) ? "t" : "d");
/** The words a form may come from: making - make, running - run, tried - try. */
const roots = (stem) => [stem, `${stem}e`, ...(/([bdfgklmnprstvz])\1$/.test(stem) ? [stem.slice(0, -1)] : []), ...(/i$/.test(stem) ? [`${stem.slice(0, -1)}y`] : [])];
function formed(w, list) {
  const find = (stem) => { for (const r of roots(stem)) if (list.has(r)) return list.get(r); return null; }; let m, s;
  if ((m = /^(.+)'s$/.exec(w)) && (s = list.get(m[1]) ?? formed(m[1], list))) return withS(s);
  if ((m = /^(.+s)'$/.exec(w)) && (s = list.get(m[1]) ?? formed(m[1], list))) return s;
  if ((m = /^(.{2,}?)(es|s)$/.exec(w)) && !/ss$/.test(w)) { s = list.get(w.slice(0, -1)) ?? (m[2] === "es" ? find(w.slice(0, -2)) : null); if (s) return withS(s); }
  if ((m = /^(.{2,})ed$/.exec(w)) && (s = find(m[1]))) return withEd(s);
  if ((m = /^(.{2,})ing$/.exec(w)) && (s = find(m[1]))) return `${s}ɪŋ`;
  for (const [end, sound] of [["ly", "li"], ["ness", "nəs"], ["less", "ləs"], ["ful", "fᵊl"], ["er", "əɹ"], ["est", "əst"]]) if (w.length > end.length + 2 && w.endsWith(end) && (s = find(w.slice(0, -end.length)))) return s + sound;
  for (let i = w.length - 3; i >= 3; i--) { const a = list.get(w.slice(0, i)), b = list.get(w.slice(i)); if (a && b) return a + b.replace("ˈ", "ˌ"); } // starlight, two known words
  return null;
}

// Which of two ways: "to record", "a record"; "I have read".
const DOES = /^(to|i|you|we|they|he|she|it|can|could|will|would|should|must|may|might|don't|didn't|please|let's|who)$/, HAS = /^(the|a|an|my|your|his|her|its|our|their|this|that|no|any|some|every|new|of)$/, DONE = /^(have|has|had|been|was|were|be|is|are|i've|you've|already)$/;
function wayOf(w, before, after) {
  if (w === "used") return after === "to" ? "VBD" : null;
  if (w === "close" && /^(to|by|enough|friends?)$/.test(after)) return null;
  return DONE.test(before) ? "VBN" : DOES.test(before) ? "VERB" : HAS.test(before) ? "NOUN" : null;
}
const VOWEL = /^[ˈˌ]?[AIOQWYaæɑɒɔəɛɜiɪuʊʌᵻᵊ]/;
/** One word, with what stands beside it. known: whether the list had it, or our rules made it. */
export function soundsOf(w, before, after, list, british) {
  if (w[0] === "=") return { s: turned(letter(w[1]), british), known: true };
  const way = wayOf(w, before, after), s = (way && list.get(`${w}|${way}`)) ?? list.get(w) ?? formed(w, list);
  return s ? { s, known: true } : { s: turned(say(w), british), known: false };
}
// Small words lose their weight inside a sentence.
function small(w, s, next) {
  const open = next && VOWEL.test(next);
  if (w === "a") return next ? "ɐ" : s; if (w === "an") return "ɐn"; if (w === "the") return open ? "ði" : "ðə";
  if (w === "to") return !next ? "tu" : open ? "tʊ" : "tə"; if (w === "i") return "ˌI";
  return s;
}

/** A sentence or more as one row of the model's letters, and the words that are not in the list. */
export function read(text, list, british = false) {
  const words = spoken(text), flat = words.flatMap((w) => w.say.map((s, k) => ({ s, stop: k === w.say.length - 1 ? w.stop : "" }))), strange = [];
  const said = flat.map((f, i) => { const got = soundsOf(f.s, flat[i - 1]?.s ?? "", flat[i + 1]?.s ?? "", list, british); if (!got.known) strange.push(f.s); return got.s; });
  return { sounds: flat.map((f, i) => small(f.s, said[i], f.stop ? "" : said[i + 1]) + f.stop).join(" "), strange: [...new Set(strange)], words: words.length };
}
