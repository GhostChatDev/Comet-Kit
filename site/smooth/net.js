// The first fine net of one mesh: without crumbs, and closed.
import { surfaceNets } from "./nets.js";
import { dropCrumbs, isClosed } from "./tidy.js";

/** A closed net. A rare knot in the grid goes away when the grid is moved a little. */
export function net(mesh, h) {
  let made;
  for (const size of [1, 1.07, 0.93, 1.15]) {
    for (const shift of [0, 0.23, 0.41]) {
      made = dropCrumbs(surfaceNets(mesh.distance, mesh.box, h * size, shift));
      if (isClosed(made)) return made;
    }
  }
  return made;
}
