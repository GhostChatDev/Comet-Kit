// The door to the smooth 3D things (cad/). The recipe may carry "heightCm", how tall the finished thing is; everything else is the usual recipe.
import { findProblems3d } from "../recipe-rules.js";
import { kit } from "./kit.js";

/** Pieces that neither stand on the floor nor touch, over others, something that does. */
function floating(pieces, low) {
  const held = pieces.filter((p) => p.boundingBox().min[2] < low + 0.02); let rest = pieces.filter((p) => !held.includes(p));
  for (let i = 0; i < held.length && rest.length; i += 1) { const touches = rest.filter((p) => p.minGap(held[i], 0.1) < 0.02); held.push(...touches); rest = rest.filter((p) => !touches.includes(p)); }
  return rest.length;
}
const MOST_CM = 30, tidy = (v) => Number(v.toFixed(2));
export async function make(given) {
  const { heightCm = 10, ...recipe } = given ?? {}, problems = findProblems3d(recipe);
  if (problems.length) return { problem: problems[0] };
  if (!(heightCm >= 1 && heightCm <= MOST_CM)) return { problem: `"heightCm" is a number from 1 to ${MOST_CM}` };
  const [{ loadManifold }, { buildParts }, { toStl, unionSolid }, { toGlb }] = await Promise.all(["shapes", "build", "stl", "glb"].map((n) => kit(`cad/${n}.mjs`)));
  const M = await loadManifold(), parts = buildParts(M, recipe);
  try {
    if (!parts.length) return { problem: "nothing is left of it: every part is cut away" };
    const stl = toStl(M, parts, { heightCm }), glb = toGlb(parts, { palette: recipe.palette, heightCm }), whole = unionSolid(M, parts), low = whole.boundingBox().min[2], pieces = whole.decompose(), big = pieces.filter((p) => p.volume() > 0.05), float = floating(big, low), loose = big.length;
    for (const p of [whole, ...pieces]) p.delete();
    const [width, depth, height] = stl.sizeMm.map((v) => tidy(v / 10)), name = recipe.name || "thing", triangles = new DataView(stl.bytes.buffer, stl.bytes.byteOffset).getUint32(80, true);
    const facts = { width, depth, height, "stands on the floor": Math.abs(low) < 0.02, "floating pieces": float, pieces: loose, parts: recipe.parts.map((p) => p.name), colours: new Set(recipe.parts.filter((p) => !p.cut).map((p) => p.colour)).size, triangles };
    return {
      facts, size: `${width} x ${depth} x ${height} cm`, triangles, show: { kind: "model", glb }, files: { GLB: [`${name}.glb`, glb], STL: [`${name}.stl`, stl.bytes] },
      // "has door" is true when a part with that name was drawn.
      find: (fact) => (fact.startsWith("has ") ? recipe.parts.some((p) => !p.cut && String(p.name).toLowerCase().includes(fact.slice(4).toLowerCase())) : Object.hasOwn(facts, fact) ? facts[fact] : undefined),
    };
  } finally { for (const p of parts) p.solid.delete(); }
}
export const factWords = 'width, depth, height (cm), pieces (separate bodies), colours (how many), "has door" (true when a part is named so)';
