// Standard parts by their size: screws, nuts, washers and ball bearings. The numbers are the nominal (largest) sizes of the named standards,
// compared on 2027-01-01 with the public tables of BOLTS (boltsparts.github.io) and, for the bearings, igus.
import { PITCH } from "./rules-more.mjs";

const SIZES = [3, 4, 5, 6, 8, 10, 12, 16, 20], row = (...v) => Object.fromEntries(SIZES.map((m, i) => [m, v[i]]));
const AF = row(5.5, 7, 8, 10, 13, 16, 18, 24, 30); // across the flats
const CLEAR = row(3.4, 4.5, 5.5, 6.6, 9, 11, 13.5, 17.5, 22); // ISO 273, middle row
const KINDS = {
  "ISO 4762": { says: "socket head cap screw", long: true, words: /\b(4762|din ?912|socket|cap|allen|inbus)\b/, head: row(5.5, 7, 8.5, 10, 13, 16, 18, 24, 30), key: row(2.5, 3, 4, 5, 6, 8, 10, 14, 17), deep: row(1.3, 2, 2.5, 3, 4, 5, 6, 8, 10), threaded: row(18, 20, 22, 24, 28, 32, 36, 44, 52) },
  "ISO 4017": { says: "hexagon head screw", long: true, words: /\b(4017|4014|din ?93[13]|hex(agon)?( head)? (screw|bolt)|bolt)\b/, high: row(2, 2.8, 3.5, 4, 5.3, 6.4, 7.5, 10, 12.5) },
  "ISO 4032": { says: "hexagon nut", words: /\b(4032|din ?934|nut)\b/, high: row(2.4, 3.2, 4.7, 5.2, 6.8, 8.4, 10.8, 14.8, 18) },
  "ISO 7089": { says: "plain washer", words: /\b(7089|din ?125|washer)\b/, hole: row(3.2, 4.3, 5.3, 6.4, 8.4, 10.5, 13, 17, 21), wide: row(7, 9, 10, 12, 16, 20, 24, 30, 37), high: row(0.5, 0.8, 1, 1.6, 1.6, 2, 2.5, 3, 3) },
};
// ISO 15: bore, outside, width
const BEARINGS = { 623: [3, 10, 4], 624: [4, 13, 5], 625: [5, 16, 5], 626: [6, 19, 6], 608: [8, 22, 7], 6000: [10, 26, 8], 6001: [12, 28, 8], 6002: [15, 32, 9], 6003: [17, 35, 10], 6004: [20, 42, 12], 6005: [25, 47, 12], 6200: [10, 30, 9], 6201: [12, 32, 10], 6202: [15, 35, 11], 6203: [17, 40, 12], 6204: [20, 47, 14], 6205: [25, 52, 15] };
const LENGTHS = [5, 6, 8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 180, 200];
const COMPARED = "compared with the public BOLTS tables, not with the paper standard", corner = (flats) => Number((flats / Math.cos(Math.PI / 6)).toFixed(4));

export const libraryList = () => ({ ...Object.fromEntries(Object.entries(KINDS).map(([iso, k]) => [iso, `${k.says}, ${SIZES.map((m) => `M${m}`).join(" ")}${k.long ? ", with a length, like M5 x 20" : ""}`])), "ISO 15": `deep groove ball bearing, ${Object.keys(BEARINGS).join(" ")}` });

function screw(iso, k, m, long) {
  const head = iso === "ISO 4762" ? { d: k.head[m], h: m } : { h: k.high[m] }, most = Number((149 * PITCH[m]).toFixed(1)), thread = Math.min(long, k.threaded?.[m] ?? long, most), parts = [];
  parts.push(k.key ? { name: "head", shape: "cylinder", ...head } : { name: "head", shape: "prism", sides: 6, d: corner(AF[m]), h: head.h });
  // A neck exactly as wide as the thread would share its skin, and the net breaks; a real one is a little thinner too.
  if (long > thread) parts.push({ name: "shank", shape: "cylinder", d: Number((m * 0.985).toFixed(3)), h: long - thread + 0.1, at: [0, 0, thread - long] });
  parts.push({ name: "thread", shape: "thread", d: m, h: thread + (long > thread ? 0 : 0.1), at: [0, 0, -long] });
  if (k.key) parts.push({ name: "socket", shape: "prism", sides: 6, d: corner(k.key[m]), h: k.deep[m] + 1, at: [0, 0, m - k.deep[m]], cut: true });
  return { parts, sizes: { d: m, length: long, headHigh: head.h, ...(k.key ? { headWide: k.head[m], key: k.key[m], socketDeep: k.deep[m] } : { acrossFlats: AF[m] }), pitch: PITCH[m], threadLong: thread }, zero: "the underside of the head is at z = 0, the thread points down" };
}

/** "M5 x 20 socket head screw", "M8 nut", "ISO 7089 M6", "608 bearing" -> { item, says, recipe, sizes, holes, source, notes } or { problem }. */
export function libraryPart(asked) {
  if (asked === undefined || asked === "") return { items: libraryList() };
  const text = String(asked).toLowerCase().replace(/(\d),(\d)/g, "$1.$2").replace(/×/g, "x"), notes = [], name = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const number = /\b(6\d{2,3})(-?(2rs|zz|2z|rs)\w*)?\b/.exec(text);
  if (/\bbearing\b/.test(text) || (number && !/\bm\d/.test(text))) {
    const size = BEARINGS[number?.[1]];
    if (!size) return { problem: `say which bearing: ${Object.keys(BEARINGS).join(", ")}` };
    const [d, wide, h] = size, ring = (wide - d) * 0.15;
    return { item: `ISO 15 ${number[1]}`, says: "deep groove ball bearing", sizes: { bore: d, outside: wide, wide: h }, source: "ISO 15, compared with the public table of igus, not with the paper standard", zero: "it stands on z = 0",
      notes: ["the outside sizes are right; inside it is one body without balls, so it does not turn"],
      recipe: { kind: "part", name: `bearing_${number[1]}`, material: "steel", parts: [{ name: "outer", shape: "tube", d: wide, inner: Number((wide - 2 * ring).toFixed(3)), h }, { name: "inner", shape: "tube", d: Number((d + 2 * ring).toFixed(3)), inner: d, h }, { name: "shield", shape: "tube", d: Number((wide - ring).toFixed(3)), inner: Number((d + ring).toFixed(3)), h: h - 0.6, at: [0, 0, 0.3] }] } };
  }
  const size = /\bm ?(\d+(?:\.\d+)?)(?: ?x ?(\d+(?:\.\d+)?))?(?: ?x ?(\d+(?:\.\d+)?))?(?![\d.])/.exec(text), m = Number(size?.[1]);
  let iso = Object.keys(KINDS).find((key) => KINDS[key].words.test(text));
  if (!iso && /\bscrew\b/.test(text)) { iso = "ISO 4762"; notes.push("guessed: a socket head cap screw"); }
  if (!iso) return { problem: `say what it is: ${Object.entries(KINDS).map(([key, k]) => `${k.says} (${key})`).join(", ")} or a bearing` };
  if (!SIZES.includes(m)) return { problem: `say its size: M${SIZES.join(", M")}` };
  // "M20 x 2.5 x 60", or "M20 x 2.5, 60 mm long": then the first number after the M is the pitch.
  const k = KINDS[iso], said = /\b(\d+(?:\.\d+)?) ?(mm )?long\b/.exec(text)?.[1], [pitch, long] = (k.long ? (size[3] ? [size[2], size[3]] : said && size[2] && said !== size[2] ? [size[2], said] : [undefined, size[2] ?? said]) : [size[2]]).map((v) => (v === undefined ? undefined : Number(v)));
  if (pitch !== undefined && pitch !== PITCH[m]) return { problem: `M${m} is made here with its usual pitch of ${PITCH[m]} mm, not ${pitch}` };
  let made;
  if (k.long) {
    if (!(long >= 2 && long <= 200)) return { problem: `say how long it is, from 2 to 200 mm, like M${m} x 20` };
    if (!LENGTHS.includes(long)) notes.push(`${long} mm is not a usual length; near it are ${LENGTHS.filter((l) => l < long).at(-1) ?? 5} and ${LENGTHS.find((l) => l > long) ?? 200}`);
    made = screw(iso, k, m, long);
    if (made.sizes.threadLong < long && !k.threaded) notes.push(`only the last ${made.sizes.threadLong} mm have a thread; the real one is threaded all along`);
  } else if (iso === "ISO 4032") made = { parts: [{ name: "nut", shape: "prism", sides: 6, d: corner(AF[m]), h: k.high[m] }, { name: "thread", shape: "thread", d: m, h: k.high[m] + 0.2, at: [0, 0, -0.1], cut: true }], sizes: { d: m, acrossFlats: AF[m], high: k.high[m], pitch: PITCH[m] }, zero: "it stands on z = 0" };
  else made = { parts: [{ name: "washer", shape: "tube", d: k.wide[m], inner: k.hole[m], h: k.high[m] }], sizes: { hole: k.hole[m], outside: k.wide[m], thick: k.high[m] }, zero: "it lies on z = 0" };
  const item = `${iso} M${m}${k.long ? ` x ${long}` : ""}`;
  return { item, says: k.says, recipe: { kind: "part", name: name(item), material: "steel", parts: made.parts }, sizes: made.sizes, holes: { through: CLEAR[m], toTap: Number((m - PITCH[m]).toFixed(2)) }, zero: made.zero, source: `${iso}, thread ISO 261, hole ISO 273; ${COMPARED}`, notes };
}
