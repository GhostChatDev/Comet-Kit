// The door to the machine parts (mech/): the files, and the numbers of the true shape.
import { kit } from "./kit.js";

const near = (a, b) => Math.abs(a - b) < 0.005;
/** Two steps that drill one and the same hole, end to end, are one hole. */
function oneEach(list) {
  const out = [];
  for (const h of list ?? []) {
    const k = ["x", "y", "z"].indexOf(h.axis), from = (q) => q.at[k] - q.depth, same = k >= 0 && out.find((o) => o.axis === h.axis && near(o.d, h.d) && [0, 1, 2].every((i) => i === k || near(o.at[i], h.at[i])) && from(h) <= o.at[k] + 0.005 && from(o) <= h.at[k] + 0.005);
    if (same) { const low = Math.min(from(same), from(h)); same.at = same.at.map((v, i) => (i === k ? Math.max(v, h.at[k]) : v)); same.depth = same.at[k] - low; same.through = same.through && h.through; } else out.push({ ...h });
  }
  return out;
}
export async function make(recipe) {
  const [{ makePart }, { inspectPart, measurePart }] = await Promise.all([kit("mech/report.mjs"), kit("mech/measure.mjs")]);
  let pieces = 1;
  const made = await makePart(recipe, { files: true, seen: (solid) => { const all = solid.decompose(); pieces = all.length; for (const one of all) one.delete(); } });
  if (!made.ok) return { problem: made.problems[0] };
  const exact = made.maker === "exact", seen = exact ? await inspectPart(recipe) : {}, { wall } = exact ? await measurePart(recipe) : {}, body = made.files.glb, holes = oneEach(seen.holes);
  const facts = { width: made.size[0], depth: made.size[1], height: made.size[2], volume: made.measured?.volumeMm3 ?? made.volumeCm3 * 1000, grams: made.grams, material: made.material, exact,
    holes: exact ? holes.length : undefined, posts: seen.posts?.length, rounds: seen.rounds?.length, wall: wall?.mm, pieces, triangles: new DataView(made.files.stl.buffer, made.files.stl.byteOffset).getUint32(80, true) };
  const kinds = { hole: exact && holes, post: seen.posts };
  return {
    facts, size: `${made.size.join(" x ")} mm, ${made.grams} g in ${made.material.length < 5 ? made.material.toUpperCase() : made.material}`, triangles: facts.triangles, warnings: made.warnings, show: { kind: "model", glb: body },
    files: { STEP: [`${made.name}.step`, made.files.step], STL: [`${made.name}.stl`, made.files.stl], GLB: [`${made.name}.glb`, body] },
    // Also: "hole 5.5" counts the holes of that width, "holes 2.d" is a size of a named thing, "from holes 1 to holes 2" the way between their middles.
    async find(fact) {
      const wide = /^(hole|post)s? (?:of )?(\d+(?:\.\d+)?)(?: ?mm)?$/.exec(fact);
      if (wide && kinds[wide[1]] && !kinds[wide[1]].some((h) => h.name === fact)) return kinds[wide[1]].filter((h) => near(h.d, Number(wide[2]))).length;
      const through = /^through(?: (\d+(?:\.\d+)?))?(?: ?mm)?$/.exec(fact);
      if (through && exact) return holes.filter((h) => h.through && (!through[1] || near(h.d, Number(through[1])))).length;
      const own = /^(.+)\.(d|r|depth)$/.exec(fact), all = ["holes", "posts", "rounds"].flatMap((k) => seen[k] ?? []);
      if (own) return all.find((h) => h.name === own[1])?.[own[2]];
      const way = /^from (.+) to (.+)$/.exec(fact);
      if (way && exact) { const got = await measurePart(recipe, { from: way[1], to: way[2] }); return got.centres ?? got.centre ?? got.distance ?? got.gap; }
      if (/^can be (printed|milled|cut from sheet)$/.test(fact) && exact) {
        const how = { printed: "print", milled: "cnc", "cut from sheet": "sheet" }[fact.slice(7)], { verdict } = (await (await kit("mech/made.mjs")).canItBeMade(recipe, { how }))[how];
        return verdict === "not checked" ? undefined : verdict.startsWith("yes");
      }
      return Object.hasOwn(facts, fact) ? facts[fact] : undefined;
    },
  };
}
export const factWords = 'width, depth, height (mm), volume (mm3), grams, holes, posts, rounds (how many), wall (the thinnest, mm), "hole 5.5" (how many closed round holes of that width; one that is cut open at its side, like a clip, is none), "through 5.5" (how many of them go right through: use it for every screw hole), "post 20", "holes 2.d" (a size of a named thing: d, r or depth), "from holes 1 to holes 2" (middle to middle, mm), "can be printed", "can be milled", "can be cut from sheet"';
