// Solids for a block recipe. Any other recipe goes to the builder it always had (`plain`).
// Caller owns every .solid and must call .delete() when done.
const SEGMENTS = 16;
const AXES = { x: 0, y: 1, z: 2 };

// A box with its edges rounded. On a `flat` side the rounding is pushed outside and cut off.
function solidOf(M, { at, size, round = 0, flat = [] }) {
  const exact = () => M.Manifold.cube(size, false);
  const r = Math.min(round, Math.min(...size) / 2);
  if (!r) return exact().translate(at);
  const lo = [0, 0, 0], hi = [...size];
  for (const [sign, axis] of flat) {
    if (sign === "-") lo[AXES[axis]] -= r;
    else hi[AXES[axis]] += r;
  }
  const ball = M.Manifold.sphere(r, SEGMENTS);
  const balls = [];
  for (const x of [lo[0] + r, hi[0] - r]) for (const y of [lo[1] + r, hi[1] - r]) for (const z of [lo[2] + r, hi[2] - r]) balls.push(ball.translate([x, y, z]));
  const hull = M.Manifold.hull(balls), cube = exact(), cut = hull.intersect(cube), out = cut.translate(at);
  for (const s of [ball, ...balls, hull, cube, cut]) s.delete();
  return out;
}

const meet = (a, b) => [0, 1, 2].every((i) => a.at[i] < b.at[i] + b.size[i] && b.at[i] < a.at[i] + a.size[i]);

/** [{ name, colour, solid }], one per box; a later box takes its space from the earlier ones. */
export function buildLook(M, recipe, plain) {
  if (!recipe.unit) return plain(M, recipe);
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
