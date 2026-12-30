// The first fine net of one mesh: without crumbs, and closed.
import { surfaceNets } from "./nets.js";
import { dropCrumbs, isClosed } from "./tidy.js";

/** A closed net. A rare knot in the grid goes away when the grid is moved a little. */
// Cell size and slack to try, in turn: a looser look for a field that is far off, then finer
// cells for a thing thinner than they are.
const TRIES = [[1, 1.15], [1, 3], [1.07, 1.15], [0.93, 1.15], [1.15, 3], [0.55, 3], [0.3, 3]];

export function net(mesh, h, meter) {
  let made;
  for (const [size, slack] of TRIES) {
    for (const shift of [0, 0.23, 0.41]) {
      made = dropCrumbs(surfaceNets(mesh.distance, mesh.box, h * size, shift, { slack, meter }));
      if (made.indices.length && isClosed(made)) return made;
      // Nothing at all: moving the grid will not find it, finer cells may.
      if (!made.indices.length) break;
    }
  }
  return made;
}
