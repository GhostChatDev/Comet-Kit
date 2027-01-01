// What changed between two versions of a part: in the recipe, in the numbers, in the named things, and in the material itself.
import { openPart } from "./measure.mjs";
import { tidy } from "./features.mjs";
import { MATERIALS } from "./rules.mjs";

const say = (v) => (v === undefined ? "nothing" : JSON.stringify(v));
/** One line for every value of the recipe that is not the same. */
function recipeLines(a, b) {
  const out = [], at = (label, x, y) => { for (const key of new Set([...Object.keys(x ?? {}), ...Object.keys(y ?? {})])) if (say(x?.[key]) !== say(y?.[key])) out.push(`${label}${key}: ${say(x?.[key])} -> ${say(y?.[key])}`); };
  const top = ({ parts, params, ...rest }) => rest;
  at("", top(a), top(b)); at("size ", a.params, b.params);
  // Steps are matched by name, and by their turn where a name comes twice.
  const keyed = (parts) => { const seen = {}; return new Map(parts.map((p) => { seen[p.name] = (seen[p.name] ?? 0) + 1; return [`${p.name}${seen[p.name] > 1 ? ` (${seen[p.name]})` : ""}`, p]; })); };
  const [x, y] = [keyed(a.parts), keyed(b.parts)];
  for (const key of new Set([...x.keys(), ...y.keys()])) if (!x.has(key)) out.push(`new step "${key}"`); else if (!y.has(key)) out.push(`step "${key}" is gone`); else at(`step "${key}", `, x.get(key), y.get(key));
  const both = [...x.keys()].filter((k) => y.has(k));
  if (both.join() !== [...y.keys()].filter((k) => x.has(k)).join()) out.push("the steps stand in another order");
  return out;
}

const MOST_EDGES = 250; // cutting two parts with more edges from each other can take a minute
const volumeOf = (cad, shape) => { try { return shape.isNull ? 0 : Math.max(0, cad.measureVolume(shape)); } catch { return 0; } };

/** { same, sizeMm, volumeMm3, grams, addedMm3, removedMm3, changed, added, gone, recipe }, or { problem }. `opened`: the first part, when it is open already. */
export async function comparePart(before, after, opened) {
  const a = opened ?? await openPart(before);
  if (a.problem) return { problem: `the first part: ${a.problem}` };
  const b = await openPart(after);
  if (b.problem) return { problem: `the second part: ${b.problem}` };
  const { cad } = a, out = { same: true, changed: [], added: [], gone: [] };
  for (const kind of ["holes", "posts", "rounds", "faces"]) {
    const [x, y] = [a, b].map((q) => new Map(q.all[kind].map((f) => [f.name, f.says])));
    for (const [name, one] of x) if (!y.has(name)) out.gone.push({ list: kind, ...one }); else if (kind !== "faces" && say(one) !== say(y.get(name))) out.changed.push({ name, list: kind, before: one, after: y.get(name) });
    for (const [name, one] of y) if (!x.has(name)) out.added.push({ list: kind, ...one });
  }
  // A face that only grew or shrank beside a changed hole is not news of its own; new and lost faces of a named hole or post are not either.
  const told = new Set([...out.added, ...out.gone].filter((q) => q.list !== "faces").map((q) => q.name)), news = (q) => q.list !== "faces" || ![...told].some((n) => q.name.startsWith(`${n}:`));
  out.added = out.added.filter(news); out.gone = out.gone.filter(news);
  const sizes = [a, b].map(({ shape }) => { const [low, high] = shape.boundingBox.bounds; return high.map((v, i) => tidy(v - low[i])); }), volumes = [a, b].map((q) => cad.measureVolume(q.shape));
  out.sizeMm = { before: sizes[0], after: sizes[1] }; out.volumeMm3 = { before: tidy(volumes[0]), after: tidy(volumes[1]) };
  out.grams = { before: tidy(volumes[0] / 1000 * MATERIALS[a.part.material], 2), after: tidy(volumes[1] / 1000 * MATERIALS[b.part.material], 2) };
  out.recipe = recipeLines(before, after);
  const many = Math.max(a.all.edges.length, b.all.edges.length) > MOST_EDGES, [lost, won] = many || !out.recipe.length ? [0, 0] : [volumeOf(cad, a.shape.cut(b.shape)), volumeOf(cad, b.shape.cut(a.shape))];
  // The two cuts must explain the two volumes; if they do not, say so instead of a wrong number.
  if (many && out.recipe.length) out.note = "added and removed material were not worked out: this part has too many edges; volumeMm3 is exact";
  else if (Math.abs(volumes[0] - lost + won - volumes[1]) > Math.max(0.01, volumes[0] * 1e-5)) out.note = "the added and removed material could not be worked out for these two";
  else { out.addedMm3 = tidy(won); out.removedMm3 = tidy(lost); }
  out.same = !out.recipe.length || (!out.changed.length && !out.added.length && !out.gone.length && !(lost > 1e-6) && !(won > 1e-6) && !out.note);
  return out;
}
