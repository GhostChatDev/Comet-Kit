// Change one named thing of a part and nothing else: "make hole 2 6 mm". One copy of a row, grid, ring or mirror becomes a step of its own.
import { comparePart } from "./compare.mjs";
import { featureNamed } from "./features.mjs";
import { openPart } from "./measure.mjs";
import { resolvePart, SHAPES } from "./rules.mjs";

const EVEN = ["box", "cylinder", "cone", "sphere", "tube", "slot", "hole"]; // these look the same in a mirror, standing upright
const sum = (a, n, b) => (typeof a === "number" && typeof b === "number" ? Number((a + n * b).toFixed(6)) : `(${a}) + ${n} * (${b})`);

/** One step with copies -> one step for each copy, in the same order and with the same name. Named sizes stay named where they can. */
function apart(raw, step) {
  const { repeat, grid, ring, mirror, ...one } = raw, at = raw.at ?? [0, 0, 0];
  let out = [{ ...one, at }], exact = step.at;
  if (repeat) out = Array.from({ length: step.repeat.count }, (_, n) => ({ ...one, at: n ? at.map((v, i) => sum(v, n, repeat.step[i])) : at }));
  if (grid) out = out.flatMap((s) => Array.from({ length: step.grid.count[0] * step.grid.count[1] }, (_, n) => { const k = [n % step.grid.count[0], Math.floor(n / step.grid.count[0])]; return { ...s, at: s.at.map((v, i) => (i < 2 && k[i] ? sum(v, k[i], grid.step[i]) : v)) }; }));
  if (!ring && !mirror) return out;
  if (repeat || grid) throw new Error(`"${raw.name}" is copied in two ways at once: write its copies as steps of their own first`);
  if (ring) {
    const [cx, cy] = step.ring.center, [x, y] = [exact[0] - cx, exact[1] - cy];
    out = Array.from({ length: step.ring.count }, (_, n) => {
      if (!n) return { ...one, at };
      const deg = (360 * n) / step.ring.count, a = (deg * Math.PI) / 180, t = step.turn ?? [0, 0, 0], about = t[2] + deg > 360 ? t[2] + deg - 360 : t[2] + deg;
      return { ...one, at: [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a), exact[2]].map((v) => Number(v.toFixed(6))), turn: [t[0], t[1], Number(about.toFixed(6))] };
    });
  }
  if (mirror) {
    if (ring || !EVEN.includes(raw.shape) || step.axis !== "z" || step.turn) throw new Error(`"${raw.name}" is mirrored, and its copies can not be written apart: give it steps of its own first`);
    for (const axis of mirror) out = out.concat(out.map((s) => ({ ...s, at: s.at.map((v, i) => (i === (axis === "x" ? 0 : 1) ? (typeof v === "number" ? -v : `0 - (${v})`) : v)) })));
  }
  return out;
}

const WORDS = [["depth", /\b(deep|depth)\b/], ["round", /\b(corners?|corner radius|round(ed|ing)?)\b/], ["radius", /\bradius\b/], ["d", /\b(diameter|dia|across)\b/], ["h", /\b(high|height|tall|thick|thickness)\b/], ["long", /\b(long|length)\b/], ["wide", /\b(wide|width)\b/], ["teeth", /\b(teeth|tooth)\b/], ["pitch", /\bpitch\b/], ["wall", /\bwall\b/]];
/** What a word means for this shape: a field and its value, or a thrown sentence. */
function field(raw, word, value) {
  const [needed, more] = SHAPES[raw.shape], has = (k) => [...needed, ...more].includes(k), box = { long: 0, wide: 1, h: 2 };
  if (raw.shape === "box" && word in box) { const size = [...raw.size]; size[box[word]] = value; return { size }; }
  if (word === "radius" && has("d")) return { d: 2 * value };
  const key = word === "radius" ? "r" : word === "long" && !has("length") ? "h" : { long: "length", wide: has("width") ? "width" : "d" }[word] ?? word ?? ["d", "r", "c", "wall", "teeth"].find(has);
  if (!key || !has(key)) throw new Error(`say what to change on "${raw.name}": a ${raw.shape} has ${[...needed, ...more].join(", ")}`);
  return { [key]: value };
}

// A new size can be read; working one out, moving, turning or taking away can not, and is never done as something else.
const BEYOND = /\b(bigger|larger|smaller|wider|narrower|deeper|shallower|longer|shorter|thicker|thinner|taller|higher|lower|more|less|by|plus|minus|add|increase|decrease|move|shift|left|right|up|down|turn|rotate|degrees?|deg|remove|delete|without|not|no|never|percent|half|twice|double)\b|%|°/;
/** Reads a sentence: the thing it names, and one size. */
function understood(said, all, recipe) {
  const say = String(said);
  const text = ` ${say.toLowerCase().replace(/(\d),(\d)/g, "$1.$2").replace(/(\d+(?:\.\d+)?)\s*(cm|centimet(?:er|re)s?|inch(?:es)?|")(?![a-z])/g, (all, v, u) => `${Number((v * (u[0] === "c" ? 10 : 25.4)).toFixed(4))} mm`).replace(/(\d)\s*(mm|millimet(er|re)s?)\b/g, "$1 ").replace(/[^a-z0-9.:_ -]/g, " ").replace(/\s+/g, " ")} `;
  const plain = (n) => [n.toLowerCase(), n.toLowerCase().replace(/s( \d+)?$/, "$1")], names = new Map();
  for (const q of [...all.holes, ...all.posts]) for (const n of plain(q.name)) names.set(n, q.name);
  all.holes.forEach((q, i) => { if (!names.has(`hole ${i + 1}`)) names.set(`hole ${i + 1}`, q.name); });
  for (const p of recipe.parts) for (const n of plain(p.name)) if (!names.has(n)) names.set(n, p.name);
  if (all.holes.length === 1 && !names.has("hole")) names.set("hole", all.holes[0].name);
  const hit = [...names.keys()].sort((a, b) => b.length - a.length).find((n) => text.includes(` ${n} `));
  if (!hit) throw new Error(`say which one: ${[...new Set([...all.holes.map((q) => q.name), ...all.posts.map((q) => q.name), ...recipe.parts.map((p) => p.name)])].join(", ")}`);
  const rest = text.replace(` ${hit} `, " "), numbers = rest.match(/(?<![a-z0-9.])-?\d+(\.\d+)?(?![a-z0-9])/g) ?? [];
  const beyond = BEYOND.exec(say.toLowerCase().replace(hit, " "))?.[0];
  if (beyond) throw new Error(`"${beyond}" can not be worked out from a sentence here: say the new size itself, like "${hit} 6 mm", or change the recipe`);
  if (!numbers.length) throw new Error(`what size should "${names.get(hit)}" have?`);
  if (numbers.length > 1) throw new Error(`give one number for "${names.get(hit)}", not ${numbers.join(" and ")}`);
  return { feature: names.get(hit), word: WORDS.find(([, re]) => re.test(rest))?.[0], value: Number(numbers[0]) };
}

/**
 * ask: { say: "make hole 2 6 mm" } or { feature: "holes 2", set: { d: 6 } }. Gives { recipe, compare } with the new recipe and
 * everything that differs, or { problem }. The recipe that was given is not touched.
 */
export async function changeFeature(recipe, { say, feature, set } = {}) {
  if ((say === undefined) === (feature === undefined)) return { problem: 'give "say", a short sentence, or "feature" and "set"' };
  const made = await openPart(recipe);
  if (made.problem) return made;
  const next = structuredClone(recipe);
  try {
    let word, value, who = feature, all = true;
    if (say !== undefined) ({ feature: who, word, value } = understood(say, made.all, recipe));
    else if (!set || typeof set !== "object" || Array.isArray(set) || !Object.keys(set).length) throw new Error('"set" holds the new values, like {"d": 6}');
    // A whole step by its name, or one copy of it: "holes 2".
    let bore = false, places = next.parts.flatMap((p, i) => (p.name === who ? [i] : []));
    if (!places.length) {
      const hit = featureNamed(made.all, who).name.split(":")[0].replace(/ \([^)]*\)( \d+)?$/, ""), name = hit.replace(/ bore( \d+)?$/, "$1");
      bore = name !== hit;
      const [, base, nth] = /^(.*) (\d+)$/.exec(name) ?? [null, name, "1"];
      let count = 0;
      for (let i = 0; i < next.parts.length && !places.length; i += 1) {
        if (next.parts[i].name !== base) continue;
        const step = made.part.parts[i], copies = (step.repeat?.count ?? 1) * (step.grid ? step.grid.count[0] * step.grid.count[1] : 1) * (step.ring?.count ?? 1) * 2 ** step.mirror.length;
        if (Number(nth) <= count + copies) {
          all = false;
          if (copies > 1) next.parts.splice(i, 1, ...apart(next.parts[i], step).map((s) => structuredClone(s)));
          places = [i + Number(nth) - count - 1];
        }
        count += copies;
      }
      if (!places.length) places = next.parts.flatMap((p, i) => (p.shape === "import" && p.name === base ? [i] : []));
      if (!places.length) throw new Error(`"${who}" is not drawn by one step: change the step itself, one of ${[...new Set(next.parts.map((p) => p.name))].join(", ")}`);
    }
    if (places.length === 1 && next.parts[places[0]].shape === "import") {
      const hole = made.all.holes.find((h) => h.name === featureNamed(made.all, who).name), d = set ? set.d : value;
      if (!hole || hole.says.counterbore || !["x", "y", "z"].includes(hole.says.axis) || typeof d !== "number" || (word ?? "d") !== "d" || (set && Object.keys(set).length > 1)) throw new Error(`of an opened STEP file only the "d" of a plain hole can be changed: ${made.all.holes.map((h) => h.name).join(", ") || "it has none"}`);
      const { at, axis, depth, d: old, through } = hole.says, k = ["x", "y", "z"].indexOf(axis), own = `${who.replace(/[^A-Za-z0-9]+/g, "_")}`, from = at.map((v, i) => (i === k ? v - depth : v));
      if (Math.abs(hole.on(hole.span[1])[k] - at[k]) > 1e-3) throw new Error(`"${who}" opens to the other side: cut it with a step of its own`);
      if (d < old) next.parts.push({ name: `${own}_plug`, shape: "cylinder", d: old + 0.02, h: depth, axis, at: from });
      next.parts.push({ name: own, shape: "hole", d, axis, at, depth });
      places = [];
    }
    for (const i of places) {
      // The d of a bore is the "inner" of a tube and the "bore" of a gear.
      const inner = ["inner", "bore"].find((k) => next.parts[i][k] !== undefined), wanted = set ?? (bore && inner && (word ?? "d") === "d" ? { d: value } : field(next.parts[i], word, value));
      for (const [name, v] of Object.entries(wanted)) {
        const key = bore && inner && name === "d" ? inner : name;
        const old = next.parts[i][key], uses = JSON.stringify(recipe).split(new RegExp(`\\b${old}\\b`)).length - 1;
        // A named size that only this one value uses is changed by its name.
        if (typeof old === "string" && typeof v === "number" && Object.hasOwn(next.params ?? {}, old) && uses === 2 && places.length === 1 && (all || next.parts.length === recipe.parts.length)) next.params[old] = v;
        else next.parts[i][key] = v;
      }
    }
  } catch (err) { return { problem: err.message }; }
  const { problems } = resolvePart(next);
  if (problems.length) return { problem: problems[0] };
  const compare = await comparePart(recipe, next, made);
  return compare.problem ? { problem: compare.problem.replace(/^the second part: /, "") } : { recipe: next, compare };
}
