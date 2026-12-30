// The first fine net of one mesh: without crumbs, and closed.
import { surfaceNets } from "./nets.js";
import { dropCrumbs, isClosed } from "./tidy.js";
import { TOO_MUCH } from "./limits.js";

/** A closed net. A rare knot in the grid goes away when the grid is moved a little. */
// Cell size and slack to try, in turn: a looser look for a field that is far off, then finer
// cells for a thing thinner than they are.
const TRIES = [[1, 1.15], [1, 10], [1.07, 1.15], [0.93, 1.15], [1.15, 10], [0.55, 10], [0.3, 10]];

const open = (name) => `mesh '${name}' cannot be closed: make its thinnest part thicker, or move apart parts that only just touch.`;

export function net(mesh, h, meter) {
  let made;
  // The first try keeps the close box; a surface that reached out of it gets room on the others.
  const wide = mesh.box.map((v, i) => v + (i < 3 ? -1 : 1) * mesh.room);
  try {
    for (const [size, slack] of TRIES) {
      for (const shift of [0, 0.23, 0.41]) {
        made = dropCrumbs(surfaceNets(mesh.distance, made ? wide : mesh.box, h * size, shift, { slack, meter }));
        if (made.indices.length && isClosed(made)) return made;
        // Nothing at all: moving the grid will not find it, finer cells may.
        if (!made.indices.length) break;
      }
    }
  } catch (error) {
    // The work ran out while trying again: the knot is the fault to name, not the size.
    if (error.message === TOO_MUCH && made?.indices.length) throw new Error(open(mesh.name));
    throw error;
  }
  return made;
}
