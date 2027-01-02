// The plan: short lines of what must be true, and code that holds each one against the numbers of the finished thing.
// A line is { says, fact, want, give?, guessed? }. want: a number, true or false, a word, or [least, most]. A fact nobody
// measured is never green: ok is true, false or null (not measured).
const MOST_LINES = 20;
const plain = (v) => v && typeof v === "object" && !Array.isArray(v), known = (v) => v !== undefined && v !== null;
const goodWant = (v) => ["number", "boolean", "string"].includes(typeof v) || (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) && v[0] <= v[1]);

/** The plan as it may be used: wrong lines are left out and named. { plan, problems } */
export function readPlan(raw) {
  const plan = [], problems = known(raw) && !Array.isArray(raw) ? ['"plan" must be a list of lines { says, fact, want }'] : [];
  for (const [i, one] of (Array.isArray(raw) ? raw : []).slice(0, MOST_LINES).entries()) {
    if (!plain(one) || typeof one.fact !== "string" || !one.fact.trim() || !goodWant(one.want)) { problems.push(`line ${i + 1} of the plan needs "says", "fact" and "want"`); continue; }
    plan.push({ says: String(one.says ?? one.fact).slice(0, 160), fact: one.fact.trim().slice(0, 120), want: one.want, ...(Number.isFinite(one.give) && one.give >= 0 ? { give: one.give } : {}), ...(one.guessed === true ? { guessed: true } : {}) });
  }
  return { plan, problems };
}

function fits({ want, give }, got) {
  if (Array.isArray(want)) return typeof got === "number" && got >= want[0] - 1e-6 && got <= want[1] + 1e-6;
  if (typeof want === "number") return typeof got === "number" && Math.abs(got - want) <= Math.max(give ?? 0, Number.isInteger(want) && Number.isInteger(got) ? 0 : 0.005) + 1e-9;
  if (typeof want === "boolean") return got === want;
  const words = (Array.isArray(got) ? got : [got]).map((w) => String(w).trim().toLowerCase());
  return words.includes(want.trim().toLowerCase());
}

/** A later plan for the same thing: what the person said stays as it was; only guessed lines may be guessed anew. */
export function keepSaid(before, after) {
  if (!Array.isArray(after) || !after.length) return before;
  const said = before.filter((l) => !l.guessed), taken = new Set(said.map((l) => l.fact));
  return [...said, ...after.filter((l) => plain(l) && !taken.has(String(l.fact).trim())).map((l) => ({ ...l, guessed: true }))];
}

/** Every line with `got` and `ok`. `find(fact)` gives a number, a word, a list of words, or undefined when it was not measured. */
export async function judge(plan, find) {
  const out = [];
  for (const one of plan) {
    let got;
    try { got = await find(one.fact); } catch { got = undefined; }
    out.push({ ...one, got: known(got) ? got : null, ok: known(got) ? fits(one, got) : null });
  }
  return out;
}
export const wrongLines = (lines) => lines.filter((l) => l.ok === false);
const show = (v) => (Array.isArray(v) ? (v.every(Number.isFinite) ? v.join(" to ") : v.join(", ") || "nothing") : v === true ? "yes" : v === false ? "no" : String(v));
/** One line for a person, such as "two holes: wanted 2, measured 1". */
export const sayLine = (l) => `${l.says}: ${l.ok === null ? `wanted ${show(l.want)}, not measured` : l.ok ? `${show(l.got)}` : `wanted ${show(l.want)}, measured ${show(l.got)}`}${l.guessed ? " (guessed)" : ""}`;

/** The same for a person: a game speaks of its things, everything else of where and what. */
export function sayChanges(list, game = false) {
  const says = list.map(([where, a, b]) => { const [top, name, part] = where.split("."); if (game && top === "missing") return ""; if (!game || top !== "things") return `${where} ${JSON.stringify(a) ?? "nothing"} → ${JSON.stringify(b) ?? "gone"}`.slice(0, 120); return part === undefined ? `${name} is ${a === undefined ? "new" : "gone"}` : ["at", "turn", "tall"].includes(part) ? `${name} stands otherwise` : ["say", "plan"].includes(part) ? "" : `${name} is made anew`; }), all = [...new Set(says.filter(Boolean))];
  return all.length ? `Changed: ${all.slice(0, 6).join("; ")}${all.length > 6 ? ` and ${all.length - 6} more` : ""}. Everything else stayed.` : "";
}
/** What differs between two recipes, as [where, before, after]; lists of named things go by their names. */
export function changes(before, after, where = "") {
  if (Object.is(before, after)) return [];
  const named = (l) => Array.isArray(l) && l.length && l.every((v) => plain(v) && typeof v.name === "string") && new Set(l.map((v) => v.name)).size === l.length;
  if (named(before) && named(after)) [before, after] = [before, after].map((l) => Object.fromEntries(l.map((v) => [v.name, v])));
  if (plain(before) && plain(after)) return [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap((k) => changes(before[k], after[k], where ? `${where}.${k}` : k));
  return JSON.stringify(before) === JSON.stringify(after) ? [] : [[where || "all", before, after]];
}
