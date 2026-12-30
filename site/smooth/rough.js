// The first look: the meshes of a rough recipe with as few triangles as hold it. The time goes
// with the triangles. Swept things (wings, armour trim) have a fixed number, so where the first
// limit does not hold them it goes up; a limit that is too low is refused early.
import { makeMeshes } from "./skin.js";

const STEPS = [6000, 9000, 13000, 20000];

export function roughMeshes(recipe) {
  for (const triangles of STEPS.slice(0, -1)) {
    try {
      return makeMeshes(recipe, { triangles });
    } catch (error) {
      if (!/needs more than/.test(error.message)) throw error;
    }
  }
  return makeMeshes(recipe, { triangles: STEPS.at(-1) });
}
