// Clean model builder: one recipe -> named, coloured Manifold parts.
// Uses partSolid and loadManifold from cad/shapes.mjs (never part_mesh.mjs or load_manifold.mjs).
import { loadManifold, partSolid } from "./shapes.mjs";
import { buildParts } from "./build.mjs";

/** Smooth solid for one standalone recipe part. Caller must .delete() the solid. */
export async function solidFor(part) {
  const M = await loadManifold();
  return partSolid(M, part);
}

/**
 * Later parts take their space away from earlier parts; cut parts only subtract.
 * Caller owns every .solid and must call .delete() when finished.
 */
// Without a state, a recipe with states builds its first one, never all of them on top of each other.
export async function buildModel(recipe, { state, pose = 0 } = {}) {
  const M = await loadManifold();
  return buildParts(M, recipe, { state, pose });
}

export { loadManifold, partSolid };
