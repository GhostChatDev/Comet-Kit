// Plain words to a machine part: "an L bracket 60 x 40 x 5 mm with 4 M4 holes, aluminium".
// Reads sizes, screws and the kind of part; the drawing of each kind is in words-parts.mjs.
// What was guessed and what was not understood is always said. No AI, no network.
import { KINDS } from "./words-parts.mjs";

const NUMBER = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
const N = "(\\d+(?:\\.\\d+)?)", MM = `${N}\\s*mm`, SCREW_NAME = "m(\\d+(?:\\.\\d)?)(?: ?x ?\\d+(?:\\.\\d+)?(?:mm)?)?", NOT_A_HOLE = "(?! (?:in )?(?:thick|high|tall|long|wide|deep|walls?|from|apart|bore|shaft))", SCREWS = "(?:countersunk|counter sunk|screw|bolt|mounting|fixing|through|small|round)";
/** Hole for a screw to pass, and the width of its countersunk head. */
export const SCREW = { 2: [2.4, 4.4], 2.5: [2.9, 5.5], 3: [3.4, 6.5], 4: [4.5, 9], 5: [5.5, 10.5], 6: [6.6, 12.5], 8: [9, 17], 10: [11, 21], 12: [13.5, 24] };
const NAMES = [["motor", "motor mount|motor plate|motor bracket|stepper mount"], ["bearing", "bearing block|bearing holder|pillow block"], ["clamp", "shaft clamp|clamp collar|shaft collar|clamp"], ["hinge", "hinge leaf|hinge"],
  ["flange", "pipe flange|flange"], ["bracket", "(?:l|angle|corner|shelf|wall)[ -]?bracket|bracket|angle iron"], ["washer", "washer"], ["spacer", "spacer|standoff|stand-off|bushing|sleeve|ring|tube"], ["knob", "grip knob|knob"],
  ["pulley", "v pulley|belt pulley|pulley"], ["gear", "spur gear|gear wheel|gear|cogwheel|cog"], ["wheel", "wheel"], ["box", "enclosure|project box|box|case|tray|bin"], ["hook", "wall hook|coat hook|hook"], ["plate", "base plate|mounting plate|plate|panel"]];
const SIZES = { long: "long|length", wide: "wide|width", high: "high|height|tall", thick: "thick|thickness", deep: "deep|depth", d: "diameter|across|outer diameter|outside", bore: "bore|centre hole|center hole|inner diameter|inside|shaft|rod|axle|pipe", wall: "walls?", hub: "hub", barrel: "barrel|knuckle", pilot: "pilot" };
const MATERIAL = { pla: "pla", petg: "petg", abs: "abs", resin: "resin", aluminium: "aluminium", aluminum: "aluminium", alu: "aluminium", brass: "brass", steel: "steel" };
const COLOUR = { red: "#b5402f", orange: "#d07a34", yellow: "#d9b23c", green: "#4f8a56", blue: "#3f6fa8", black: "#3a3d42", white: "#e8e8e4", grey: "#8b9096", gray: "#8b9096", brass: "#c9a24b", steel: "#9aa3ad", aluminium: "#b9c0c8" };
const FILLER = new Set("plate a an the and with of for to in on it its that has have is are please make me i want need mm by x at from made part piece simple small big large plain that's which each side holes hole screws screw bolts bolt size sized 1 v split collar clamp machine holder bearing door gate cabinet mount support 3d print printed".split(" "));

/** { recipe, understood, guessed, unknown } or { problem }. */
export function partFromWords(text) {
  let rest = ` ${String(text ?? "").toLowerCase().slice(0, 600).replace(/[×✕*]/g, "x").replace(/[″“”]|''/g, '"').replace(/(?<![\d.,])[1-9]\d{0,2}(?:,\d{3})+(?![\d,])/g, (v) => v.replaceAll(",", "")).replace(/(?<=\d),(?=\d)/g, ".").replace(/[,;()!?]/g, " ").replace(/\.(?!\d)/g, " ")} `.replace(/\s+/g, " ");
  const want = { round: true }, understood = [];
  const eat = (pattern, use) => {
    const found = new RegExp(`(?<![\\w.])(?:${pattern})(?![\\w])`).exec(rest);
    if (!found) return false;
    const said = use(found);
    if (said === false) return false;
    understood.push(found[0].trim());
    rest = `${rest.slice(0, found.index)} ${rest.slice(found.index + found[0].length)}`.replace(/\s+/g, " ");
    return true;
  };
  // Fractions of an inch, number words, then every length in millimetres. "4 1/4 inch holes" are four holes.
  const part = (a, b) => Number((a / b).toFixed(6));
  rest = rest.replace(/(?<![\w./])(\d+)([ -])([1-9]\d*)\/([1-9]\d*)(?![\w./])(?=( ?(?:"|inch(?:es)?) (?:\w+ )?(?:holes|screws|bolts))?)/g, (all, whole, gap, a, b, several) => (several && gap === " " ? `${whole} ${part(a, b)}` : String(Number(whole) + part(a, b))));
  rest = rest.replace(/(?<![\w./])([1-9]\d*)\/([1-9]\d*)(?![\w./])/g, (all, a, b) => String(part(a, b)));
  rest = rest.replace(/\b(two|three|four|five|six|seven|eight|nine|ten|twelve)\b/g, (w) => NUMBER[w]).replace(/\bone (?=\S+ ?(?:hole|screw|bolt))/g, "1 ");
  const unit = { cm: 10, centimetres: 10, centimeters: 10, inch: 25.4, inches: 25.4, '"': 25.4, mm: 1, millimetres: 1, millimeters: 1 }, U = "(cm|centimet(?:re|er)s|inch(?:es)?|\"|mm|millimet(?:re|er)s)(?![a-z])";
  const short = (v) => String(Number(v.toFixed(3)));
  // Each number has its own unit, or else the next one that is written after it.
  rest = rest.replace(new RegExp(`(?<![\\w.])${N}(?: ?${U})? ?(?:x|by) ?${N}(?: ?${U})?(?: ?(?:x|by) ?${N})?(?: ?${U})?`, "g"), (all, a, u1, b, u2, c, u3) => { const last = u3 || u2 || u1 || "mm", own = [u1 || u2 || u3, u2 || u3 || u1, u3 || u2 || u1]; return `${[a, b, c].map((v, i) => v && short(v * unit[own[i] || last])).filter(Boolean).join("x")}mm `; });
  rest = rest.replace(new RegExp(`${N}[ -]?${U}`, "g"), (all, v, u) => `${short(v * unit[u])}mm `).replace(/\s+/g, " ");
  eat(`${N}x${N}x${N}mm`, (m) => { want.sizes = m.slice(1, 4).map(Number); });
  if (!want.sizes) eat(`${N}x${N}mm`, (m) => { want.sizes = m.slice(1, 3).map(Number); });
  eat("nema ?(\\d+)", (m) => { want.nema = Number(m[1]); });
  eat(`(\\d+)[ -]?(?:teeth|tooth)`, (m) => { want.teeth = Number(m[1]); });
  eat(`module ${N}(?:mm)?|m(?:odule)?=${N}`, (m) => { want.module = Number(m[1] || m[2]); });
  eat(`(?:on |with |in )?(?:a |an )?${MM} (?:bolt |hole |pitch )?circle`, (m) => { want.circle = Number(m[1]); });
  const holes = (count, m, d) => { want.holes = count === undefined || count === null ? undefined : Number(count); if (m) want.screw = Number(m); else if (d) want.holeSize = Number(d); };
  eat(`(\\d+) (?:${SCREWS} )*${SCREW_NAME} (?:${SCREWS} )*(?:holes?|screws?|bolts?)`, (m) => holes(m[1], m[2]))
    || eat(`(\\d+) (?:${SCREWS} )*holes? (?:for|of|with) (?:an? )?${SCREW_NAME}(?: (?:screws?|bolts?))?`, (m) => holes(m[1], m[2]))
    || eat(`(\\d+) (?:${SCREWS} )*holes?(?: (?:for|of|with|each|are))* ${MM}(?: (?:in )?(?:diameter|dia|across|each))*${NOT_A_HOLE}`, (m) => holes(m[1], null, m[2])) || eat(`(\\d+) ${MM} (?:${SCREWS} )*holes?`, (m) => holes(m[1], null, m[2]))
    || eat(`(\\d+) (?:${SCREWS} )*(?:holes?|screws|bolts)`, (m) => holes(m[1]));
  // One hole with its size: which one it is depends on the kind of part, below.
  eat(`(?:an? |one |1 )*${MM}(?: (?:diameter|${SCREWS}))* hole`, (m) => { want.hole = Number(m[1]); }) || eat(`(?:an? |one |1 )*(?:${SCREWS} )*hole (?:of |with )*${MM}(?: (?:diameter|across))?${NOT_A_HOLE}`, (m) => { want.hole = Number(m[1]); });
  eat(`(?:corners? radius|round(?:ed)? corners?|corners? round(?:ed)?)(?: (?:of|with|is|by))* ${MM}(?: radius)?|${MM} (?:corners? radius|radius corners?|round(?:ed)? corners?)`, (m) => { want.corner = Number(m[1] || m[2]); });
  eat(`(?:an? |for )*${SCREW_NAME}(?: (?:screws?|bolts?|holes?))?`, (m) => { if (want.screw) return false; want.screw = Number(m[1]); return true; });
  for (const [key, names] of Object.entries(SIZES)) {
    eat(`${MM} (?:in )?(?:${names})(?: hole)?`, (m) => { want[key] = Number(m[1]); }) || eat(`(?:${names}) (?:of |is |= ?)?${MM}`, (m) => { want[key] = Number(m[1]); });
  }
  eat(`${MM} radius|radius (?:of )?${MM}`, (m) => { want.d ??= 2 * Number(m[1] || m[2]); });
  for (const [kind, names] of NAMES) if (!want.kind) eat(`(?:${names})s?`, () => { want.kind = kind; });
  eat(MM, (m) => { want.main = Number(m[1]); });
  eat("countersunk|counter sunk|countersink|flat head", () => { want.countersink = true; }) || (understood.some((w) => /counter ?sunk/.test(w)) && (want.countersink = true));
  eat("(?:with )?(?:ribs?|gussets?|supports?)|strong|stronger|heavy duty|reinforced", () => { want.rib = true; });
  eat("sharp corners?|square corners?|not rounded", () => { want.round = false; }) || eat("round(?:ed)?(?: corners?)?|soft corners?", () => {});
  eat("(?:with )?(?:an? )?hub", () => { want.hub ??= true; });
  eat("(?:with )?(?:an? )?set ?screw", () => { want.set = true; });
  for (const [w, material] of Object.entries(MATERIAL)) eat(w, () => { want.material ??= material; });
  for (const w of Object.keys(COLOUR)) eat(w, () => { want.colour ??= COLOUR[w]; });
  const unknown = rest.trim().split(" ").filter((w) => w && !FILLER.has(w));
  if (!want.kind) return { problem: `Say which part: ${NAMES.map(([k]) => k).join(", ")}. For example: "a plate 80 x 50 x 4 mm with 4 M4 holes".`, understood, unknown };
  if (want.screw && !SCREW[want.screw]) return { problem: `M${want.screw} is not in the table: use M${Object.keys(SCREW).map(Number).sort((a, b) => a - b).join(", M")}.`, understood, unknown };
  if (want.hole !== undefined) {
    if (want.bore === undefined && !["box", "bracket", "hook", "hinge"].includes(want.kind)) want.bore = want.hole;
    else if (want.holes === undefined && want.screw === undefined) { want.holes = 1; want.holeSize = want.hole; }
    else unknown.push(`${want.hole}mm hole`);
  }
  const guessed = [], notes = [], used = new Set(["kind", "hole", "round", "material", "colour"]);
  const seen = new Proxy(want, { get: (all, key) => { used.add(key); return all[key]; } });
  const made = KINDS[want.kind](seen, {
    size: (value, fallback, name) => { if (value !== undefined && value !== true) return value; const v = Number(fallback.toFixed(2)); guessed.push(`${name} ${v} mm`); return v; },
    get screw() { used.add("screw"); return SCREW[want.screw ?? 4]; }, note: (line) => notes.push(line), saidScrew: want.screw !== undefined || want.holeSize !== undefined, guess: (line) => guessed.push(line),
  });
  if (made.problem) return { problem: made.problem, understood, unknown };
  // What was said and no drawing took up is never passed over in silence.
  const says = { sizes: () => `${want.sizes.join(" x ")} mm`, main: () => `${want.main} mm`, d: () => `${want.d} mm across`, holes: () => `${want.holes} holes`, holeSize: () => `holes of ${want.holeSize} mm`, screw: () => `M${want.screw}`, corner: () => `corner radius ${want.corner} mm`, circle: () => `${want.circle} mm circle`, teeth: () => `${want.teeth} teeth`, nema: () => `NEMA ${want.nema}`, countersink: () => "countersunk", rib: () => "stronger, with ribs", set: () => "set screw", module: () => `module ${want.module}` };
  if (want.hub === true) says.hub = () => "hub";
  if (want.holes === { motor: 4, bearing: 2, clamp: 1 }[want.kind]) used.add("holes"); // these always have that many
  for (const key of Object.keys(want)) if (want[key] !== undefined && !used.has(key)) unknown.push(says[key]?.() ?? `${want[key]} mm ${key}`);
  return { recipe: { kind: "part", name: made.name || want.kind, material: want.material || "pla", colour: want.colour || COLOUR[want.material] || "#8fa0b3", params: made.params, parts: made.parts }, understood, guessed, unknown, notes };
}
