// A sprite recipe (voxels, not millimetres) -> its smooth printable model: STL and GLB.
import { buildModel } from "../cad/model.mjs";
import { loadManifold } from "../cad/shapes.mjs";
import { toStl } from "../cad/stl.mjs";
import { toGlb } from "../cad/glb.mjs";

export async function thingModel(recipe, heightCm = 8) {
  const parts = await buildModel(recipe, { state: recipe.states?.at(-1) }); // a crop is modelled ripe
  try {
    const M = await loadManifold();
    return { stl: toStl(M, parts, { heightCm }).bytes, glb: toGlb(parts, { palette: recipe.palette, heightCm }) };
  } finally {
    for (const p of parts) p.solid.delete();
  }
}
