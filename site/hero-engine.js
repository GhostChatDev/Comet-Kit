// The 3D maker (cad/ and its engine), loaded once for the hero pages.
import { buildLook } from "./look-build.js";

// cad/ sits beside the page in dist/site, and one level above it in the repository.
const CAD = /\/site\/[^/]*$/.test(globalThis.location?.pathname || "") ? "../cad/" : "./cad/";

export async function loadEngine() {
  const [{ loadManifold }, { buildParts }, { toGlb }, { toStl }] =
    await Promise.all(["shapes", "build", "glb", "stl"].map((name) => import(`${CAD}${name}.mjs`)));
  return { M: await loadManifold(), cad: { buildParts: (M, recipe) => buildLook(M, recipe, buildParts), toGlb, toStl } };
}
