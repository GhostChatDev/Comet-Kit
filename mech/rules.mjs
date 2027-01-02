// The rules of a machine part recipe (millimetres). resolvePart() gives the recipe with
// every named size worked out, or one clear sentence for each mistake.
import { evaluate } from "./expr.mjs";
import { CHANGING, MORE, readMore } from "./rules-more.mjs";

export const MAX_STEPS = 100, MAX_COPIES = 100, MAX_SIZE = 1000, MAX_POINTS = 200;

/** shape -> [needed sizes, optional sizes] */
export const SHAPES = {
  box: [["size"], ["round", "chamfer"]],
  cylinder: [["d", "h"], ["chamfer"]],
  cone: [["d", "d2", "h"], []],
  sphere: [["d"], []],
  tube: [["d", "inner", "h"], []],
  prism: [["sides", "d", "h"], []],
  slot: [["length", "width", "h"], []],
  extrude: [["points", "h"], ["round"]],
  revolve: [["profile"], []],
  gear: [["teeth", "module", "h"], ["bore"]],
  hole: [["d"], ["depth", "counterbore", "countersink"]],
  ...MORE,
};
const COMMON = ["name", "shape", "at", "axis", "turn", "cut", "repeat", "ring", "grid", "mirror"];
const KEYS = ["kind", "name", "params", "parts", "material", "colour"];
export const MATERIALS = { pla: 1.24, petg: 1.27, abs: 1.04, resin: 1.12, aluminium: 2.7, brass: 8.5, steel: 7.85 };

const isObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const word = /^[A-Za-z0-9_-]{1,40}$/;

function partValues(raw, names, who, out) {
  const spec = Object.hasOwn(SHAPES, raw.shape) ? SHAPES[raw.shape] : null;
  if (!spec) { out.push(`${who}: "shape" must be one of ${Object.keys(SHAPES).join(", ")}`); return null; }
  const [needed, optional] = spec, common = CHANGING.includes(raw.shape) ? ["name", "shape"] : COMMON;
  for (const key of Object.keys(raw)) {
    if (![...common, ...needed, ...optional].includes(key)) out.push(`${who}: a ${raw.shape} has no "${key}": use ${[...needed, ...optional, ...common.slice(2)].join(", ")}`);
  }
  for (const key of needed) if (raw[key] === undefined) out.push(`${who}: a ${raw.shape} needs "${key}"`);
  if (out.length) return null;
  const number = (v, label, { min = -MAX_SIZE, max = MAX_SIZE, whole = false } = {}) => {
    let n;
    try { n = evaluate(v, names); } catch (err) { out.push(`${who}, ${label}: ${err.message}`); return NaN; }
    if (n < min || n > max || (whole && !Number.isInteger(n))) {
      out.push(`${who}: "${label}" is ${Number(n.toFixed(3))}, it must be ${whole ? "a whole number " : ""}from ${min} to ${max}`);
    }
    return n;
  };
  const size = (v, label) => number(v, label, { min: 0.05 });
  const list = (v, label, length, each = number) => {
    if (!Array.isArray(v) || v.length !== length) { out.push(`${who}: "${label}" is a list of ${length} numbers`); return Array(length).fill(NaN); }
    return v.map((x) => each(x, label));
  };
  const p = { name: raw.name, shape: raw.shape, cut: raw.shape === "hole" ? true : raw.cut === true };
  if (raw.cut !== undefined && typeof raw.cut !== "boolean") out.push(`${who}: "cut" is true or false`);
  p.at = raw.at === undefined ? [0, 0, 0] : list(raw.at, "at", 3);
  p.axis = raw.axis ?? "z";
  if (!["x", "y", "z"].includes(p.axis)) out.push(`${who}: "axis" is "x", "y" or "z"`);
  if (raw.turn !== undefined) p.turn = list(raw.turn, "turn", 3, (v, l) => number(v, l, { min: -360, max: 360 }));
  if (raw.mirror !== undefined && !["x", "y", "xy"].includes(raw.mirror)) out.push(`${who}: "mirror" is "x", "y" or "xy"`);
  p.mirror = raw.mirror ?? "";
  if (raw.shape === "box") p.size = list(raw.size, "size", 3, size);
  for (const key of ["d", "d2", "h", "inner", "length", "width", "module", "depth", "bore", "countersink"]) {
    if (raw[key] !== undefined) p[key] = key === "d2" || key === "bore" ? number(raw[key], key, { min: 0 }) : size(raw[key], key);
  }
  if (raw.round !== undefined) p.round = number(raw.round, "round", { min: 0 });
  if (raw.chamfer !== undefined) p.chamfer = number(raw.chamfer, "chamfer", { min: 0 });
  if (raw.sides !== undefined) p.sides = number(raw.sides, "sides", { min: 3, max: 64, whole: true });
  if (raw.teeth !== undefined) p.teeth = number(raw.teeth, "teeth", { min: 6, max: 120, whole: true });
  for (const [key, least] of [["points", 3], ["profile", 3]]) {
    if (raw[key] === undefined) continue;
    if (!Array.isArray(raw[key]) || raw[key].length < least || raw[key].length > MAX_POINTS) out.push(`${who}: "${key}" is a list of ${least} to ${MAX_POINTS} points [[a,b], ...]`);
    else p[key] = raw[key].map((q) => list(q, key, 2));
  }
  if (p.profile && p.profile.some(([r]) => r < 0)) out.push(`${who}: the first number of each "profile" point is a distance from the axis, 0 or more`);
  if (Object.hasOwn(MORE, raw.shape)) readMore(raw, p, { number, size, list, say: (text) => out.push(`${who}: ${text}`) });
  if (p.inner >= p.d) out.push(`${who}: "inner" must be smaller than "d"`);
  if (raw.counterbore !== undefined) {
    if (!isObject(raw.counterbore)) out.push(`${who}: "counterbore" looks like {"d": 11, "depth": 6}`);
    else p.counterbore = { d: size(raw.counterbore.d, "counterbore d"), depth: size(raw.counterbore.depth, "counterbore depth") };
  }
  for (const key of ["repeat", "ring", "grid"]) {
    const r = raw[key];
    if (r === undefined) continue;
    if (!isObject(r)) { out.push(`${who}: "${key}" must be an object`); continue; }
    const count = (v) => number(v, `${key} count`, { min: 1, max: MAX_COPIES, whole: true });
    if (key === "repeat") p.repeat = { count: count(r.count), step: list(r.step, "repeat step", 3) };
    if (key === "ring") p.ring = { count: count(r.count), center: r.center === undefined ? [0, 0] : list(r.center, "ring center", 2) };
    if (key === "grid") p.grid = { count: list(r.count, "grid count", 2, count), step: list(r.step, "grid step", 2) };
  }
  return p;
}

/** { part: the recipe with numbers only, problems: [] } or { part: null, problems }. */
export function resolvePart(recipe) {
  const problems = [];
  const stop = (...p) => ({ part: null, problems: p });
  if (!isObject(recipe) || recipe.kind !== "part") return stop('a machine part recipe is an object with "kind": "part"');
  for (const k of Object.keys(recipe)) if (!KEYS.includes(k)) problems.push(`the recipe has the unknown word "${k}": use ${KEYS.join(", ")}`);
  if (typeof recipe.name !== "string" || !word.test(recipe.name)) problems.push('the recipe needs a "name" of up to 40 letters, numbers, _ or -');
  if (recipe.material !== undefined && !Object.hasOwn(MATERIALS, recipe.material)) problems.push(`"material" is one of ${Object.keys(MATERIALS).join(", ")}`);
  if (recipe.colour !== undefined && !/^#[0-9a-fA-F]{6}$/.test(recipe.colour)) problems.push('"colour" is written like "#8899aa"');
  const names = Object.create(null);
  if (recipe.params !== undefined && !isObject(recipe.params)) problems.push('"params" is an object of named sizes, like {"width": 40}');
  else {
    for (const [name, value] of Object.entries(recipe.params ?? {})) {
      if (!/^[A-Za-z_]\w{0,30}$/.test(name)) problems.push(`the size name "${name}" must be letters, numbers or _`);
      try { names[name] = evaluate(value, names); } catch (err) { problems.push(`size "${name}": ${err.message}`); }
    }
  }
  if (!Array.isArray(recipe.parts) || recipe.parts.length < 1 || recipe.parts.length > MAX_STEPS) {
    return stop(...problems, `the recipe needs "parts", a list of 1 to ${MAX_STEPS}`);
  }
  const parts = recipe.parts.map((raw, i) => {
    if (!isObject(raw) || typeof raw.name !== "string" || !raw.name.trim()) { problems.push(`part ${i + 1} must be an object with a "name"`); return null; }
    const found = [];
    const p = partValues(raw, names, `part "${raw.name}"`, found);
    problems.push(...found);
    return p;
  });
  const copies = parts.reduce((s, p) => s + (p ? (p.repeat?.count ?? 1) * (p.ring?.count ?? 1) * (p.grid ? p.grid.count[0] * p.grid.count[1] : 1) * 2 ** p.mirror.length : 0), 0);
  if (copies > 500) problems.push("this part has over 500 copies of shapes: use fewer repeats");
  if (problems.length) return stop(...problems);
  return { part: { name: recipe.name, material: recipe.material ?? "pla", colour: recipe.colour ?? "#8fa0b3", params: names, parts }, problems: [] };
}
