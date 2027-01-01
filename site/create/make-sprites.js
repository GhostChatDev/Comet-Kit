// The door to our pixel people (Sprite Studio): one of the cast in new colours, with every move in eight directions.
import { readSprite, spriteGuide } from "../ai-guides.js";
import { dressedTable, lab, namesOf, rgbOf } from "../sprite-colours.js";
import { castWears, notWorn, spread, thingsOf, wearsInWords } from "./cast-wears.js";
import { readIndexed } from "./indexed.js";
import { kitBytes, kitText } from "./kit.js";

const FROM = "pixel/people/sprites-new/", ROUND = ["right", "down_right", "down", "down_left", "left", "up_left", "up", "up_right"], FIELDS = ["kind", "who", "colours", "show", "name"];
export const MOVES = { idle: "Stand", walk: "Walk", run: "Run", strike: "Strike", action: "Job", jump: "Jump", cheer: "Cheer", hurt: "Hurt", fall: "Fall" };
let cast = null;
/** Everybody with their colour names: a Map of name -> { more, colours, names }; names also has every place of a colour, like "leather.feet". */
const people = () => (cast ??= (async () => new Map(await Promise.all(JSON.parse(await kitText(`${FROM}index.json`)).people.map(async ({ name, more }) => { const { parts } = JSON.parse(await kitText(`${FROM}${name}.json`)); return [name, { more, colours: Object.fromEntries(parts.map((p) => [p.name, p.colour])), names: namesOf(parts) }]; }))))().catch((err) => { cast = null; throw err; }));
const kept = new Map(); // the two sheets of the last person, still in their own colours
async function sheetsOf(name, more) {
  if (!kept.has(name)) { kept.clear(); kept.set(name, Promise.all([name, ...(more ? [`${name}_more`] : [])].map(async (file) => ({ file, meta: JSON.parse(await kitText(`${FROM}${file}.json`)), image: await readIndexed(await kitBytes(`${FROM}${file}.png`)) })))); }
  try { return await kept.get(name); } catch (err) { kept.delete(name); throw err; }
}
/** Dots that are drawn in one picture, and whether they touch its rim. */
function seenIn({ image, meta }, row, f) {
  const [w, h] = meta.cell; let drawn = 0, rim = false;
  for (let y = 0; y < h; y += 1) { const from = (row.y + y) * image.width + f * w; for (let x = 0; x < w; x += 1) if ((image.clear[image.dots[from + x]] ?? 255) > 0) { drawn += 1; if (!x || !y || x === w - 1 || y === h - 1) rim = true; } }
  return { drawn, rim };
}

const apart = (a, b) => Math.hypot(...lab(rgbOf(a)).map((v, i) => v - lab(rgbOf(b))[i]));
/** A promise of something this person does not wear is wrong, whatever fact the line leans on; and a thing has its colour only when all of it has. */
function doubted({ says, fact, want }, who, things, paints, colourOf) {
  if (fact.startsWith("has ")) return "";
  const missing = notWorn(who, says); if (missing) return `no ${missing} on the ${who}`;
  if (!/ colour$/.test(fact) || !/^#[0-9a-f]{6}$/i.test(want)) return "";
  const words = says.replace(/\(.*?\)/g, "").toLowerCase().match(/[a-z]+/g) ?? [], named = words.filter((w) => things.has(w)), of = paints(fact.slice(0, -7)), thing = things.has(fact.slice(0, -7)) ? fact.slice(0, -7) : named.length === 1 ? named[0] : null;
  const left = thing && things.get(thing).filter((n) => apart(colourOf(n), want) > 0.12);
  return left?.length ? `${left.length === things.get(thing).length ? "the" : "part of the"} ${thing} has another colour; "${thing}" paints all of it` : thing && !things.get(thing).some((n) => of.some((m) => n === m || n.startsWith(`${m}.`) || m.startsWith(`${n}.`))) ? `"${fact}" is not the ${thing}` : "";
}

export async function make(recipe) {
  const all = await people(), mine = recipe?.colours && typeof recipe.colours === "object" && !Array.isArray(recipe.colours), got = readSprite(mine && all.has(recipe.who) ? { ...recipe, colours: spread(recipe.who, recipe.colours) } : recipe, (who) => (all.has(who) ? [...all.get(who).names.keys()] : null));
  if (got.problem) return { problem: recipe?.kind === "sprite" ? `${got.problem} There are ${[...all.keys()].join(", ")}.` : got.problem };
  const { show = "idle" } = recipe, warnings = [...got.warnings, ...Object.keys(recipe).filter((k) => !FIELDS.includes(k)).map((k) => `"${k}" is no field of a sprite`)], sheets = (await sheetsOf(got.who, all.get(got.who).more)).map((s) => ({ ...s, image: s.image.withTable(dressedTable(s.meta.parts, got.colours, s.image.table)) }));
  const rows = sheets.flatMap((sheet) => sheet.meta.rows.map((row) => ({ sheet, row }))), clips = Object.keys(MOVES).filter((c) => rows.some(({ row }) => row.clip === c)), rowOf = (way, clip) => rows.find(({ row }) => row.view === ROUND[way] && row.clip === clip);
  if (!clips.includes(show)) return { problem: `there is no move "${String(show).slice(0, 30)}" to show; there are ${clips.join(", ")}` };
  let empty = 0, cut = 0, pictures = 0; for (const { sheet, row } of rows) for (let f = 0; f < row.frames; f += 1, pictures += 1) { const { drawn, rim } = seenIn(sheet, row, f); if (drawn < 200) empty += 1; if (rim) cut += 1; }
  const { names } = all.get(got.who), things = thingsOf(got.who), colourOf = (n) => got.colours[n] ?? got.colours[n.split(".")[0]] ?? names.get(n), paints = (n) => things.get(n) ?? (names.has(n) ? [n] : []);
  const colours = { ...all.get(got.who).colours, ...got.colours }, facts = { who: got.who, directions: new Set(rows.map(({ row }) => row.view)).size, moves: clips, "how many moves": clips.length, pictures, "missing directions": clips.length * 8 - rows.length, "empty frames": empty, "cut at the edge": cut, "plays first": show, "words not understood": warnings.length, "new colours": Object.keys(mine ? recipe.colours : {}).length, ...Object.fromEntries(Object.entries(colours).map(([n, c]) => [`${n} colour`, c])) };
  const [w, h] = [0, 1].map((k) => Math.max(...sheets.map((s) => s.meta.cell[k]))), called = String(recipe.name || got.who).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || got.who;
  const picture = (way, clip, f) => { const { sheet, row } = rowOf(way, clip), [cw, ch] = sheet.meta.cell; return { data: sheet.image.cut(f * cw, row.y, cw, ch), width: cw, height: ch, foot: sheet.meta.pivot }; };
  const files = Object.fromEntries(sheets.flatMap(({ image, meta }, i) => [[i ? "PNG 2" : "PNG", [`${called}${i ? "_more" : ""}.png`, image.bytes()]], [i ? "JSON 2" : "JSON", [`${called}${i ? "_more" : ""}.json`, JSON.stringify({ ...meta, name: called })]]]));
  files.Godot = [`${called}-godot.zip`, async () => { const [{ packOf }, { playerText }] = await Promise.all([import("../sprite-pack.js"), import("./sheet-pack.js")]); return packOf(called, Object.fromEntries(sheets.map((_, i) => [i ? "more" : "base", { png: files[i ? "PNG 2" : "PNG"][1], json: files[i ? "JSON 2" : "JSON"][1] }])), await playerText()); }];
  return { facts, size: `${clips.length} moves, 8 directions, ${pictures} pictures`, warnings, show: { kind: "sheet", ways: 8, front: 2, cell: [w, h], person: true, moves: clips.map((c) => [c, MOVES[c]]), first: show, frames: (clip) => rowOf(2, clip).row.frames, ticks: (clip) => rowOf(2, clip).row.ticks, fps: 8, picture }, files, find: (fact) => (fact.startsWith("has ") ? castWears(got.who, fact.slice(4)) : / colour$/.test(fact) && paints(fact.slice(0, -7)).length ? colourOf(paints(fact.slice(0, -7))[0]) : Object.hasOwn(facts, fact) ? facts[fact] : undefined),
    doubt: (line) => doubted(line, got.who, things, paints, colourOf) };
}
export const guide = async () => { const all = await people(); return `${spriteGuide("knight", new Map([...all].map(([name, { colours }]) => [name, colours])), wearsInWords()).replace(/ On my screen now: \w+\./, "")}
- show: the move that is played first, one of ${Object.keys(MOVES).join(", ")} (action is what the job does: the smith at the anvil, the chef with the pan). All are always in the file, in eight directions.
- name: for the files, like "green_chef".
Change only the colours I spoke of. Nothing else can be changed: nothing can be put on or taken off, not the clothes, the hair, the body or what they hold. Asked for somebody who is not in the list, take the one who comes closest only when the idea still fits, else say that you can not. When the one I ask for does not wear a thing I name, take another of the list who does if that fits the idea as well, else say that it can not be added.`; };
export const factWords = 'who (a name of the list), "has hood" (true or false for anything worn or held: write such a line for a thing in the wish that gets no colour), "apron colour" (#rrggbb; it also says that the apron is there, so no second line for that; the thing that was spoken of, or a colour name of that very person), "new colours" (how many), "plays first" (a move), moves (a name in the list), "how many moves", pictures, directions';
