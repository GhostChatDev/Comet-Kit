// Reads a person recipe (plain JSON, often written by an AI) and holds it to the rules. What it does not know is said in a
// plain sentence and left out; it never guesses and never breaks. The same recipe always gives the same person.
import * as W from "./person-words.js";
import { shortName } from "../plain-name.js";

const HEX = /^#[0-9a-f]{6}$/i, isMap = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const KNOWN = ["kind", "name", "body", "build", "tall", "skin", "eyes", "lips", "belt", "scarf", ...Object.keys(W.PLACES)];
export const TALL = { woman: [1.4, 2.05], man: [1.4, 2.15], child: [0.9, 1.5] };

/** { person, warnings } or { problem }. */
export function readPerson(recipe) {
  if (!isMap(recipe)) return { problem: "This is not a person recipe: it should be one JSON object." };
  if (recipe.kind !== "person") return { problem: 'This is not a person recipe: it should begin with "kind": "person".' };
  const warnings = [], say = (t) => { if (!warnings.includes(t)) warnings.push(t); }, given = (k) => recipe[k] !== undefined && recipe[k] !== null;
  const colour = (v, usual, where) => { if (v === undefined || v === null) return usual; if (typeof v === "string" && HEX.test(v)) return v.toLowerCase(); say(`${where}: "${String(v).slice(0, 30)}" is not a colour like #aa3322`); return usual; };
  const word = (v, table, usual, where) => { if (v === undefined || v === null) return usual; if (typeof v === "string" && Object.hasOwn(table, v)) return v; say(`${where}: "${String(v).slice(0, 30)}" is not known. It knows ${Object.keys(table).join(", ")}`); return usual; };
  for (const k of Object.keys(recipe)) if (!KNOWN.includes(k)) say(`"${k.slice(0, 30)}" is not part of a person recipe`);

  const body = word(recipe.body, W.BODY, "woman", "body"), build = word(recipe.build, W.BUILD, "normal", "build"), [low, high] = TALL[body];
  const p = { name: typeof recipe.name === "string" && recipe.name.trim() ? shortName(recipe.name.trim()) : "Somebody", body, build, skin: colour(recipe.skin, "#d9a07a", "skin"), eyes: colour(recipe.eyes, null, "eyes"), lips: body === "woman" ? colour(recipe.lips, null, "lips") : null };
  if (given("tall")) {
    const n = Number(recipe.tall);
    if (!Number.isFinite(n)) say("tall: needs a number in metres"); else { p.tall = Math.min(high, Math.max(low, n)); if (p.tall !== n) say(`tall: ${n} became ${p.tall}, a ${body} is ${low} to ${high} metres`); }
  }
  for (const [place, [table, first, second]] of Object.entries(W.PLACES)) {
    const hand = place === "left" || place === "right", own = typeof recipe[place] === "string" ? { style: recipe[place] } : recipe[place];
    if (own === undefined || own === null) { p[place] = null; continue; }
    if (!isMap(own)) { say(`${place}: should be like {"style": "${Object.keys(table)[0]}", "colour": "#aa3322"}`); p[place] = null; continue; }
    const style = word(own.style, table, hand ? null : W.USUAL[place], place);
    if (!style) { if (own.style === undefined) say(`${place}: says no "style"`); p[place] = null; continue; }
    p[place] = { style, colour: colour(own.colour, first, place), second: colour(own.second, second, place) };
    for (const k of Object.keys(own)) if (!["style", "colour", "second", ...(place === "top" ? ["sleeves", "pattern"] : [])].includes(k)) say(`${place}: "${k.slice(0, 30)}" is not known`);
  }
  // Everybody is dressed: what is left out is filled with the plain thing.
  for (const place of ["hair", "top", "legs", "shoes"]) p[place] ||= { style: W.USUAL[place], colour: W.PLACES[place][1], second: W.PLACES[place][2] };
  const top = isMap(recipe.top) ? recipe.top : {};
  p.top.sleeves = word(top.sleeves, W.SLEEVES, ["tank", "bare"].includes(p.top.style) ? "none" : p.top.style === "tee" ? "short" : "long", "sleeves");
  p.top.pattern = word(top.pattern, W.PATTERN, "plain", "pattern");
  if (p.top.style === "bare" && body !== "man") { say("top: bare is for a man only, it became a tank"); p.top.style = "tank"; }
  if (p.beard && body !== "man") { say("beard: is for a man only"); p.beard = null; }
  if (p.beard && !p.beard.colour) p.beard.colour = p.hair.colour;
  for (const thing of W.ONLY_LEFT) if (p.right?.style === thing) { say(`right: ${thing} goes in the left hand`); if (!p.left) p.left = p.right; p.right = null; }
  for (const place of ["belt", "scarf"]) { const own = typeof recipe[place] === "string" ? { colour: recipe[place] } : recipe[place]; p[place] = isMap(own) ? { colour: colour(own.colour, "#5a3a26", place), second: colour(own.second, "#c9a25a", place) } : null; }
  return { person: p, warnings };
}
