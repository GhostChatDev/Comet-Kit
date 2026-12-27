// A recipe -> everything about the part: size, weight, warnings and the files.
import { checkPrint } from "../cad/check.mjs";
import { toStl } from "../cad/stl.mjs";
import { toGlb } from "../cad/glb.mjs";
import { loadManifold } from "../cad/shapes.mjs";
import { buildPart } from "./build.mjs";
import { MATERIALS } from "./rules.mjs";
import { toStep } from "./step.mjs";

const round = (v, places = 2) => Number(v.toFixed(places));
export const MIN_HOLE = 2; // smaller holes often close up when printed

/**
 * { ok, problems, warnings, size: [x, y, z] mm, volumeCm3, grams, material, params, files }.
 * files (only with { files: true }) are { stl, step, glb }: bytes, text and bytes.
 */
export async function makePart(recipe, { files = false } = {}) {
  const { solid, part, problems, idle = [] } = await buildPart(recipe);
  if (!solid) return { ok: false, problems };
  try {
    const M = await loadManifold();
    const { min, max } = solid.boundingBox();
    const size = max.map((v, i) => round(v - min[i]));
    const volume = solid.volume() / 1000;
    const solids = [{ name: part.name, colour: part.colour, solid }];
    const check = checkPrint(M, solids, { heightCm: (max[2] - min[2]) / 10 });
    const warnings = [...idle, ...check.problems];
    const tiny = part.parts.filter((p) => p.shape === "hole" && p.d < MIN_HOLE).map((p) => p.name);
    if (tiny.length) warnings.push(`holes under ${MIN_HOLE} mm often close up when printed: ${tiny.join(", ")}`);
    const report = {
      ok: true, problems: [], warnings, size, volumeCm3: round(volume), material: part.material,
      grams: round(volume * MATERIALS[part.material], 1), params: part.params, name: part.name,
    };
    if (files) {
      report.files = {
        stl: toStl(M, solids, { heightCm: (max[2] - min[2]) / 10, mirror: false }).bytes,
        step: toStep(solid, part.name),
        glb: toGlb(solids, { heightCm: (max[2] - min[2]) / 10, mirror: false }),
      };
    }
    return report;
  } finally {
    solid.delete();
  }
}
