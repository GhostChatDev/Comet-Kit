import { cellsOf, facesOf, boxesOf } from "./voxels.js";
import { solidFrom } from "./figure-mesh.js";

// Solids for a block recipe. Any other recipe goes to the builder it always had (`plain`).
// Caller owns every .solid and must call .delete() when done.
const SEGMENTS = 16;
const AXES = { x: 0, y: 1, z: 2 };

// A box with its edges rounded. On a `flat` side the rounding is pushed outside and cut off.
// A rounded box of one size is worked out once, at the corner of the world, and then only moved.
const made = new Map();
function solidOf(M, { at, size, round = 0, flat = [], stud = false }) {
  if (stud) { // the knob of a toy brick
    const knob = M.Manifold.cylinder(size[2], size[0] / 2, size[0] / 2, 14, false), moved = knob.translate([at[0] + size[0] / 2, at[1] + size[1] / 2, at[2]]);
    knob.delete();
    return moved;
  }
  const exact = () => M.Manifold.cube(size, false);
  const r = Math.min(round, Math.min(...size) / 2);
  if (!r) return exact().translate(at);
  const key = `${size} ${r} ${flat}`;
  if (made.get(key)?.M === M) return made.get(key).solid.translate(at);
  const lo = [0, 0, 0], hi = [...size];
  for (const [sign, axis] of flat) {
    if (sign === "-") lo[AXES[axis]] -= r;
    else hi[AXES[axis]] += r;
  }
  const ball = M.Manifold.sphere(r, SEGMENTS);
  const balls = [];
  for (const x of [lo[0] + r, hi[0] - r]) for (const y of [lo[1] + r, hi[1] - r]) for (const z of [lo[2] + r, hi[2] - r]) balls.push(ball.translate([x, y, z]));
  const hull = M.Manifold.hull(balls), cube = exact(), cut = hull.intersect(cube);
  for (const s of [ball, ...balls, hull, cube]) s.delete();
  if (made.size >= 300) { // never grows without end
    for (const old of made.values()) old.solid.delete();
    made.clear();
  }
  cut.numTri(); // the engine is lazy: work it out now, once
  made.set(key, { M, solid: cut });
  return cut.translate(at);
}

/** Work out a block hero's rounded boxes a few at a time, so the page can still be touched. */
export async function warm(M, recipe) {
  if (!recipe.unit || recipe.voxel || recipe.figure) return;
  let since = performance.now();
  for (const part of recipe.parts) {
    solidOf(M, part).delete();
    if (performance.now() - since < 30) continue;
    await new Promise((done) => setTimeout(done));
    since = performance.now();
  }
}

const meet = (a, b) => [0, 1, 2].every((i) => a.at[i] < b.at[i] + b.size[i] && b.at[i] < a.at[i] + a.size[i]);

// Cubes: one shape for each part and colour, merged so nothing is left inside; `faces` draws them.
function cubes(M, recipe) {
  const all = cellsOf(recipe), names = new Map();
  for (const cell of all) names.set(cell.name, [...(names.get(cell.name) || []), cell]);
  return [...names].flatMap(([name, cells]) => {
    const faces = facesOf(cells);
    return [...new Set(cells.map((c) => c.colour))].map((colour, i) => {
      const boxes = boxesOf(cells.filter((c) => c.colour === colour)).map(({ at, size }) => {
        const cube = M.Manifold.cube(size, false), moved = cube.translate(at);
        cube.delete();
        return moved;
      });
      const solid = M.Manifold.union(boxes);
      boxes.forEach((b) => b.delete());
      return { name, colour, solid, faces: i ? null : faces, drawn: true };
    });
  });
}

/** [{ name, colour, solid }], one per box; a later box takes its space from the earlier ones. */
export function buildLook(M, recipe, plain) {
  if (!recipe.unit) return plain(M, recipe);
  if (recipe.voxel) return cubes(M, recipe);
  if (recipe.figure) return recipe.parts.map(({ name, colour, make }) => ({ name, colour, solid: solidFrom(make(), M), ...(recipe.flat ? { flat: true } : {}) }));
  const kept = [];
  for (const part of recipe.parts) {
    const own = solidOf(M, part);
    for (const item of kept) {
      if (!meet(item.part, part)) continue;
      const next = item.solid.subtract(own);
      item.solid.delete();
      item.solid = next;
    }
    kept.push({ part, solid: own });
  }
  return kept.flatMap(({ part, solid }) => {
    if (!solid.isEmpty()) return [{ name: part.name, colour: part.colour, solid }];
    solid.delete();
    return [];
  });
}
