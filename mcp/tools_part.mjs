// The machine-part side of the tools: check a part recipe, look at it, and write its files.
import { buildPart } from "../mech/build.mjs";
import { makePart } from "../mech/report.mjs";
import { partPicture } from "../mech/view.mjs";
import { encodePng } from "./png.mjs";

export const isPart = (recipe) => Boolean(recipe) && typeof recipe === "object" && recipe.kind === "part";

export const partSpecs = (recipeProp) => [
  { name: "make_part", description: "Build an exact machine part (millimetres) and save STEP with true round faces, STL, GLB and a picture, with size, weight, the measured holes and print warnings. Read get_guide with kind part first. Example: {\"recipe\":{\"kind\":\"part\",\"name\":\"spacer\",\"parts\":[{\"name\":\"ring\",\"shape\":\"tube\",\"d\":12,\"inner\":5.5,\"h\":8}]}}", inputSchema: { type: "object", properties: { recipe: recipeProp("Part recipe with kind part") }, required: ["recipe"], additionalProperties: false } },
];

// maker "flat" means the old maker stepped in: round faces are many small flats, and "warnings" says why. Tell the person.
const summary = (r) => ({ maker: r.maker, sizeMm: r.size, ...(r.measured ? { measured: r.measured } : {}), volumeCm3: r.volumeCm3, grams: r.grams, material: r.material, params: r.params, warnings: r.warnings });

/** { text, image? } or { problem }. */
export async function checkPartRecipe(recipe) {
  const report = await makePart(recipe);
  return report.ok ? { text: JSON.stringify({ ok: true, ...summary(report) }) } : { problem: report.problems[0] };
}

export async function lookAtPart(recipe) {
  const { solid, part, problems } = await buildPart(recipe);
  if (!solid) return { problem: problems[0] };
  try {
    const picture = partPicture(solid, part.colour);
    return { image: encodePng(picture.width, picture.height, picture.data), text: "Seen from a corner, the top, the front (from -y) and the right (from +x). Check every hole and wall is where you meant it." };
  } finally {
    solid.delete();
  }
}

/** `write(fileName, bytes)` saves into the output folder and gives { path }. */
export async function runMakePart(recipe, base, write) {
  let image = null;
  const report = await makePart(recipe, { files: true, seen: (solid, part) => { const p = partPicture(solid, part.colour); image = encodePng(p.width, p.height, p.data); } });
  if (!report.ok) return { problem: report.problems[0] };
  const paths = {
    stepPath: write(`${base}.step`, new TextEncoder().encode(report.files.step)).path,
    stlPath: write(`${base}.stl`, report.files.stl).path,
    glbPath: write(`${base}.glb`, report.files.glb).path,
    previewPngPath: write(`${base}-preview.png`, image).path,
  };
  return { text: JSON.stringify({ ...paths, ...summary(report) }), image };
}
