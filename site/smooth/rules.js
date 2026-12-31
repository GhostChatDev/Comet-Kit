// Checks a recipe. A recipe is data from a stranger: nothing in it is trusted.
import { partFaults, eyeFaults, mouthFaults, patternFaults } from "./rules-shapes.js";
import { readPlain } from "./plain.js";
import { costFaults } from "./cost.js";

const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const isName = (v) => typeof v === "string" && /^[A-Za-z][A-Za-z0-9_ -]{0,39}$/.test(v);
const isHex = (v) => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
const inside = (v, low, high) => Number.isFinite(v) && v >= low && v <= high;
const isPoint = (v) => Array.isArray(v) && v.length === 3 && v.every((c) => inside(c, -10, 10));

const unknown = (thing, keys, who) => Object.keys(thing).filter((k) => !keys.includes(k)).map((k) => `${who}: unknown key '${String(k).slice(0, 30)}'`);

/** The first name on a loop of `name -> next(name)`, if there is one. */
function loop(names, next) {
  for (const name of names) {
    const seen = new Set();
    for (let at = name; at !== undefined; at = next(at)) {
      if (seen.has(at)) return at;
      seen.add(at);
    }
  }
  return undefined;
}

function boneFaults(bones) {
  if (!Array.isArray(bones) || bones.length > 64) return ["bones must be a list of at most 64"];
  const out = [], parents = new Map();
  bones.forEach((b, i) => {
    if (!isObject(b) || !isName(b.name)) { out.push(`bone ${i + 1} needs a name`); return; }
    const who = `bone '${b.name}'`;
    out.push(...unknown(b, ["name", "parent", "at", "mirror"], who));
    if (!isPoint(b.at)) out.push(`${who}: at needs three numbers from -10 to 10`);
    if (b.mirror !== undefined && typeof b.mirror !== "boolean") out.push(`${who}: mirror is true or false`);
    if (parents.has(b.name)) out.push(`${who} is there twice`);
    parents.set(b.name, b.parent);
  });
  for (const [name, parent] of parents) {
    if (parent !== undefined && !parents.has(parent)) out.push(`bone '${name}': there is no bone '${String(parent).slice(0, 40)}'`);
  }
  const bad = loop(parents.keys(), (n) => parents.get(n));
  if (bad !== undefined) out.push(`bones make a loop at '${bad}'`);
  // A mirrored bone becomes a left and a right one: their names must be free too.
  const final = new Set();
  for (const b of bones.filter((x) => isObject(x) && isName(x.name))) {
    for (const name of b.mirror ? [`${b.name}_l`, `${b.name}_r`] : [b.name]) {
      if (final.has(name)) out.push(`bone '${name}' is there twice: a mirrored bone makes names ending _l and _r`);
      final.add(name);
    }
  }
  return out;
}

function meshFaults(meshes, used) {
  if (!isObject(meshes)) return ["meshes must be a set of names"];
  const out = [];
  for (const [name, set] of Object.entries(meshes)) {
    const who = `mesh '${name.slice(0, 40)}'`;
    if (!isObject(set)) { out.push(`${who} must be a set of words`); continue; }
    out.push(...unknown(set, ["look", "over", "thick", "sink", "fine", "shade", "swept", "pattern"], who));
    if (set.look !== undefined && !["skin", "shiny", "soft", "glow", "fur", "metal"].includes(set.look)) out.push(`${who}: look is skin, fur, soft, shiny, metal or glow`);
    if (set.swept !== undefined && typeof set.swept !== "boolean") out.push(`${who}: swept is true or false`);
    if (set.over !== undefined && (set.over === name || !used.has(set.over))) out.push(`${who}: over needs another mesh that has parts`);
    if (set.thick !== undefined && !inside(set.thick, 0.004, 1)) out.push(`${who}: thick is from 0.004 to 1`);
    if (set.sink !== undefined && !inside(set.sink, 0.004, 1)) out.push(`${who}: sink is from 0.004 to 1`);
    if (set.fine !== undefined && !inside(set.fine, 0.25, 6)) out.push(`${who}: fine is from 0.25 to 6`);
    if (set.shade !== undefined && !inside(set.shade, 0, 1)) out.push(`${who}: shade is from 0 to 1`);
    if (set.pattern !== undefined) out.push(...patternFaults(set.pattern, who));
  }
  const over = (n) => (Object.hasOwn(meshes, n) && isObject(meshes[n]) ? meshes[n].over : undefined);
  if (loop(Object.keys(meshes), over) !== undefined) out.push("meshes lie over each other in a loop");
  return out;
}

/** The faults of anything at all, as plain sentences. It never throws. */
export function checkRecipe(value) {
  const { data, fault } = readPlain(value);
  if (fault) return [fault];
  const faults = faultsOf(data);
  // Only a sound recipe can be measured.
  return faults.length ? faults.slice(0, 50) : costFaults(data);
}

function faultsOf(recipe) {
  if (!isObject(recipe) || recipe.smooth !== 1) return ["this is not a smooth recipe (smooth: 1 is missing)"];
  const out = unknown(recipe, ["smooth", "name", "height", "plan", "colours", "meshes", "bones", "parts", "paint", "eyes", "gaze", "mouths"], "recipe");
  if (recipe.name !== undefined && !(typeof recipe.name === "string" && recipe.name.length <= 80)) out.push("name is at most 80 letters");
  if (recipe.height !== undefined && !inside(recipe.height, 0.05, 100)) out.push("height is in metres, from 0.05 to 100");
  if (recipe.plan !== undefined && !isName(recipe.plan)) out.push("plan is one word");
  const colours = recipe.colours === undefined ? {} : recipe.colours;
  if (!isObject(colours) || Object.keys(colours).length > 40) out.push("colours must be a set of at most 40");
  else for (const [name, hex] of Object.entries(colours)) if (!isName(name) || !isHex(hex)) out.push(`colour '${name.slice(0, 40)}' needs a value like #1f6fb0`);
  const bones = recipe.bones === undefined ? [] : recipe.bones;
  out.push(...boneFaults(bones));
  const { parts, paint = [] } = recipe;
  if (!Array.isArray(parts) || !parts.length || parts.length > 160) return [...out, "parts must be a list of 1 to 160"];
  const names = {
    colour: (c) => isHex(c) || (typeof c === "string" && isObject(colours) && Object.hasOwn(colours, c)),
    bone: (b) => Array.isArray(bones) && bones.some((x) => isObject(x) && x.name === b),
    mesh: isName,
  };
  const used = new Set(parts.filter((p) => isObject(p) && !p.cut).map((p) => p.mesh));
  const ids = new Set();
  parts.forEach((part, i) => {
    if (!isObject(part)) { out.push(`part ${i + 1} must be a set of words`); return; }
    const who = isName(part.id) ? `part '${part.id}'` : `part ${i + 1}`;
    if (!isName(part.id)) out.push(`${who} needs an id`);
    if (ids.has(part.id)) out.push(`${who} is there twice`);
    ids.add(part.id);
    if (!used.has(part.mesh)) out.push(`${who}: its mesh has only cuts`);
    out.push(...partFaults(part, who, names, false));
    const swept = isObject(recipe.meshes) && Object.hasOwn(recipe.meshes, part.mesh) && recipe.meshes[part.mesh]?.swept === true;
    if (part.shape === "lid" && !swept) out.push(`${who}: a lid needs a swept mesh`);
    if (swept && (part.cut || !["sheet", "lid", "curve", "limb", "cone", "ring"].includes(part.shape))) out.push(`${who}: a swept mesh takes sheet, lid, curve, limb, cone or ring, and no cut`);
  });
  if (recipe.meshes !== undefined) out.push(...meshFaults(recipe.meshes, used));
  for (const [list, word] of [[recipe.eyes, "eye"], [recipe.mouths, "mouth"]]) {
    (Array.isArray(list) ? list : []).forEach((thing, i) => {
      const set = isObject(thing) && isObject(recipe.meshes) && Object.hasOwn(recipe.meshes, thing.mesh) ? recipe.meshes[thing.mesh] : null;
      if (set?.swept === true) out.push(`${word} ${i + 1}: it needs a melted mesh, not a swept one`);
    });
  }
  if (used.has("eyes")) out.push("no part may use the mesh 'eyes': the recipe's eyes are drawn there");
  if ([...used].some((m) => typeof m === "string" && / (rim|lids)$/.test(m))) out.push("no part may use a mesh whose name ends in ' rim' or ' lids': the engine draws those");
  for (const part of parts) if (isObject(part) && part.rim !== undefined && !(isObject(recipe.meshes) && recipe.meshes[part.mesh]?.over)) out.push(`part '${String(part.id).slice(0, 40)}': a rim goes round a part of a shell, never round a cut`);
  const { eyes = [], gaze } = recipe;
  if (!Array.isArray(eyes) || eyes.length > 8) out.push("eyes must be a list of at most 8");
  else eyes.forEach((eye, i) => {
    if (!isObject(eye)) out.push(`eye ${i + 1} must be a set of words`);
    else out.push(...eyeFaults(eye, `eye ${i + 1}`, { ...names, mesh: (m) => used.has(m) }));
  });
  if (gaze !== undefined && !isPoint(gaze)) out.push("gaze needs three numbers from -10 to 10");
  const { mouths = [] } = recipe;
  if (!Array.isArray(mouths) || mouths.length > 4) out.push("mouths must be a list of at most 4");
  else mouths.forEach((mouth, i) => {
    if (!isObject(mouth)) out.push(`mouth ${i + 1} must be a set of words`);
    else out.push(...mouthFaults(mouth, `mouth ${i + 1}`, { ...names, mesh: (m) => used.has(m) }));
  });
  if (!Array.isArray(paint) || paint.length > 100) return [...out, "paint must be a list of at most 100"];
  paint.forEach((p, i) => {
    const who = `paint ${i + 1}`;
    if (!isObject(p)) { out.push(`${who} must be a set of words`); return; }
    if (!used.has(p.mesh)) out.push(`${who}: there is no mesh '${String(p.mesh).slice(0, 40)}'`);
    out.push(...partFaults(p, who, names, true));
  });
  return out;
}
