// Recipe -> one unioned printable Manifold per state (or per pose angle).
import { copies, placeCopy } from "./copies.mjs";
import { partSolid } from "./part_mesh.mjs";

export function validateRecipe(recipe) {
  const problems = [];
  if (!recipe || typeof recipe !== "object") return ["recipe must be a JSON object"];
  const s = recipe.size;
  if (!Array.isArray(s) || s.length !== 3 || s.some((v) => !Number.isInteger(v) || v < 1 || v > 64)) {
    problems.push('size must be three whole numbers from 1 to 64');
  }
  if (!Array.isArray(recipe.parts) || recipe.parts.length < 1 || recipe.parts.length > 200) {
    problems.push("parts must be a list of 1 to 200 items");
  } else {
    recipe.parts.forEach((p, i) => {
      if (!p || typeof p.name !== "string") problems.push(`part ${i + 1} needs a name`);
      else if (!["box", "cylinder", "cone", "sphere", "gable"].includes(p.shape)) {
        problems.push(`part ${p.name}: unknown shape ${p.shape}`);
      }
      if (!Array.isArray(p.at) || p.at.length !== 3) problems.push(`part ${i + 1}: at must be [x,y,z]`);
      if (!Array.isArray(p.size) || p.size.length !== 3) problems.push(`part ${i + 1}: size must be [w,l,h]`);
    });
  }
  return problems;
}

// Build one frame's solid. `angles` maps part index -> part-turn degrees (default: turn.from).
export function buildModel(M, recipe, { state = null, angles = {}, pose = 0 } = {}) {
  const problems = validateRecipe(recipe);
  if (problems.length) throw new Error(problems.join("; "));
  const grid = recipe.size;
  let acc = null;
  try {
    recipe.parts.forEach((part, i) => {
      if (state !== null && !(part.in || [state]).includes(state)) return;
      const angle = i in angles ? angles[i] : (part.turn ? (part.turn.from || 0) + pose * ((part.turn.to || 0) - (part.turn.from || 0)) : 0);
      for (const c of copies(part)) {
        const base = partSolid(M, part);
        const placed = placeCopy(base, part, grid, c, angle);
        base.delete();
        if (part.cut) {
          if (acc) {
            const next = acc.subtract(placed);
            acc.delete();
            acc = next;
          }
        } else {
          const next = acc ? acc.add(placed) : placed.clone();
          if (acc) acc.delete();
          acc = next;
        }
        placed.delete();
      }
    });
  } catch (err) {
    if (acc) acc.delete();
    throw err;
  }
  if (!acc || acc.status() !== "NoError" || acc.isEmpty()) {
    if (acc) acc.delete();
    throw new Error(`model for state ${state ?? "default"} is empty or invalid`);
  }
  return acc;
}
