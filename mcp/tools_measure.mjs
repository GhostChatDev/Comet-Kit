// The measuring side of the machine-part tools: inspect, measure, change one thing, compare two versions, try a fit.
import fs from "node:fs";
import path from "node:path";
import { changeFeature } from "../mech/change.mjs";
import { comparePart } from "../mech/compare.mjs";
import { fitParts } from "../mech/fit.mjs";
import { isStepName, setStepReader } from "../mech/import.mjs";
import { libraryPart } from "../mech/library.mjs";
import { canItBeMade } from "../mech/made.mjs";
import { inspectPart, measurePart } from "../mech/measure.mjs";

const spec = (name, description, properties, required) => ({ name, description, inputSchema: { type: "object", properties, required, additionalProperties: false } });
const three = (description) => ({ type: "array", items: { type: "number" }, description });

export const measureSpecs = (recipeProp) => {
  const recipe = recipeProp("Part recipe with kind part");
  return [
    spec("inspect", "List every hole, post, round edge, face and edge of a machine part by name, with its size and place in mm, read from the exact shape. Use these names in measure and change_feature. Example: {\"recipe\":{\"kind\":\"part\",\"name\":\"plate\",\"parts\":[{\"name\":\"plate\",\"shape\":\"box\",\"size\":[60,30,5]},{\"name\":\"holes\",\"shape\":\"hole\",\"d\":5.5,\"at\":[-20,0,5],\"repeat\":{\"count\":2,\"step\":[40,0,0]}}]},\"only\":\"holes\"}", { recipe, only: { type: "string", description: "holes, posts, rounds, faces or edges; leave out for all" } }, ["recipe"]),
    spec("measure", "Measure a machine part on its exact shape: size, volume, weight, middle of weight and thinnest wall (sharp: two faces that run out to a knife edge); or, with from and to, the gap, distance and angle between two named things. Compare every line of your plan with these numbers. Example: {\"recipe\":{\"kind\":\"part\",\"name\":\"plate\",\"parts\":[{\"name\":\"plate\",\"shape\":\"box\",\"size\":[60,30,5]},{\"name\":\"holes\",\"shape\":\"hole\",\"d\":5.5,\"at\":[-20,0,5],\"repeat\":{\"count\":2,\"step\":[40,0,0]}}]},\"from\":\"holes 1\",\"to\":\"holes 2\"}", { recipe, from: { type: "string", description: "A name from inspect" }, to: { type: "string", description: "A name from inspect" } }, ["recipe"]),
    spec("change_feature", "Change one thing of a machine part; everything else stays. Gives the new recipe and all that differs. Say it in a short sentence, or give \"feature\":\"holes 2\" with \"set\":{\"d\":6}. Example: {\"recipe\":{\"kind\":\"part\",\"name\":\"plate\",\"parts\":[{\"name\":\"plate\",\"shape\":\"box\",\"size\":[60,30,5]},{\"name\":\"holes\",\"shape\":\"hole\",\"d\":5.5,\"at\":[-20,0,5],\"repeat\":{\"count\":2,\"step\":[40,0,0]}}]},\"say\":\"make hole 2 6 mm\"}", { recipe, say: { type: "string", description: "A short sentence with one name and one number" }, feature: { type: "string", description: "A name from inspect, or the name of a step for all its copies" }, set: { type: "object", description: "New values of that step, such as {\"d\": 6}" } }, ["recipe"]),
    spec("compare", "What changed between two versions of a machine part: recipe lines, holes and posts, size, weight, and how much material was added and removed. Example: {\"before\":{\"kind\":\"part\",\"name\":\"plate\",\"parts\":[{\"name\":\"plate\",\"shape\":\"box\",\"size\":[60,30,5]},{\"name\":\"holes\",\"shape\":\"hole\",\"d\":5.5,\"at\":[-20,0,5],\"repeat\":{\"count\":2,\"step\":[40,0,0]}}]},\"after\":{\"kind\":\"part\",\"name\":\"plate\",\"parts\":[{\"name\":\"plate\",\"shape\":\"box\",\"size\":[60,30,5]},{\"name\":\"holes\",\"shape\":\"hole\",\"d\":6,\"at\":[-20,0,5],\"repeat\":{\"count\":2,\"step\":[40,0,0]}}]}}", { before: recipe, after: recipe }, ["before", "after"]),
    spec("fit", "Put two machine parts together: do they touch, overlap or stand apart, and how much play has every pin in its hole (mm). Example: {\"first\":{\"kind\":\"part\",\"name\":\"plate\",\"parts\":[{\"name\":\"plate\",\"shape\":\"box\",\"size\":[60,30,5]},{\"name\":\"holes\",\"shape\":\"hole\",\"d\":5.5,\"at\":[-20,0,5],\"repeat\":{\"count\":2,\"step\":[40,0,0]}}]},\"second\":{\"kind\":\"part\",\"name\":\"pin\",\"parts\":[{\"name\":\"pin\",\"shape\":\"cylinder\",\"d\":5,\"h\":12}]},\"at\":[-20,0,0]}", { first: recipe, second: recipe, at: three("Where the second part is put [x, y, z] mm"), turn: three("How it is turned first [rx, ry, rz] degrees") }, ["first", "second"]),
    spec("library", "Standard parts by size, from tables whose source is named: screws (ISO 4762, ISO 4017), nuts, washers and ball bearings. Gives the recipe, its sizes and the holes it needs; with nothing asked, the list. Example: {\"item\":\"M5 x 20 socket head screw\"}",
      { item: { type: "string", description: "What and which size, such as M8 nut, ISO 7089 M6, 608 bearing" } }, []),
    spec("can_it_be_made", "Can a machine part be 3D printed, milled or cut from sheet metal? Counts walls, overhangs, reach, inner corners and holes by rules of thumb, names what is wrong, and says \"not checked\" where it can not know. Example: {\"recipe\":{\"kind\":\"part\",\"name\":\"plate\",\"parts\":[{\"name\":\"plate\",\"shape\":\"box\",\"size\":[60,30,3]}]},\"how\":\"print\"}",
      { recipe, how: { type: "string", enum: ["print", "cnc", "sheet"], description: "Leave it out for all three" }, bed: three("The printer's size in mm, [220, 220, 250] when left out") }, ["recipe"]),
    spec("open_step", "Open a STEP file that lies in the output folder and go on working with it: gives a recipe that begins with it, and every hole and face by name. Add steps to that recipe, or use change_feature. Say which, like {\"step\":\"bracket.step\"}; with nothing, it lists the STEP files there. Example: {}",
      { step: { type: "string", description: "Plain name of the STEP file in the output folder, such as bracket.step" }, material: { type: "string", description: "What it is made of, for the weight" } }, []),
  ];
};

const MOST = 30 * 1024 * 1024;
/** A STEP file is read only from the output folder: no folders in the name, no links. */
export function readStepsFrom(outDir) {
  setStepReader((name) => {
    if (!isStepName(name)) throw new Error('"step" is the plain name of a STEP file in the output folder, such as bracket.step');
    const full = path.join(outDir, name);
    let info;
    try { info = fs.lstatSync(full); } catch { throw new Error(`there is no ${name} in the output folder; put it into ${outDir} first`); }
    if (!info.isFile()) throw new Error(`${name} is not a plain file`);
    if (info.size > MOST) throw new Error(`${name} is over 30 MB`);
    return fs.readFileSync(full);
  });
}
async function openStep({ step, material }, outDir) {
  if (step === undefined) {
    const files = fs.existsSync(outDir) ? fs.readdirSync(outDir).filter(isStepName).sort().slice(0, 100) : [];
    return { files, note: files.length ? "pass one of these as step" : `there is no STEP file in the output folder yet; put one into ${outDir}` };
  }
  if (!isStepName(step)) return { problem: '"step" is the plain name of a STEP file in the output folder, such as bracket.step' };
  const recipe = { kind: "part", name: step.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]+/g, "_").slice(0, 40) || "part", ...(material ? { material } : {}), parts: [{ name: "base", shape: "import", step }] }, seen = await inspectPart(recipe);
  return seen.problem ? seen : { recipe, ...seen };
}

const RUN = {
  inspect: ({ recipe, only }) => inspectPart(recipe, { only }),
  measure: ({ recipe, from, to }) => measurePart(recipe, { from, to }),
  change_feature: ({ recipe, ...ask }) => changeFeature(recipe, ask),
  compare: ({ before, after }) => comparePart(before, after),
  library: ({ item }) => libraryPart(item),
  can_it_be_made: ({ recipe, how, bed }) => canItBeMade(recipe, { how, bed }),
  open_step: openStep,
  fit: ({ first, second, at, turn }) => fitParts(first, second, { at, turn }),
};
/** { text } or { problem }; null when it is another tool. */
export async function runMeasureTool(name, args, outDir) {
  if (!Object.hasOwn(RUN, name)) return null;
  const answer = await RUN[name](args, outDir);
  return answer.problem ? answer : { text: JSON.stringify(answer) };
}
