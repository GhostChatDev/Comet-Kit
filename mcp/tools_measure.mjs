// The measuring side of the machine-part tools: inspect, measure, change one thing, compare two versions, try a fit.
import { changeFeature } from "../mech/change.mjs";
import { comparePart } from "../mech/compare.mjs";
import { fitParts } from "../mech/fit.mjs";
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
  ];
};

const RUN = {
  inspect: ({ recipe, only }) => inspectPart(recipe, { only }),
  measure: ({ recipe, from, to }) => measurePart(recipe, { from, to }),
  change_feature: ({ recipe, ...ask }) => changeFeature(recipe, ask),
  compare: ({ before, after }) => comparePart(before, after),
  fit: ({ first, second, at, turn }) => fitParts(first, second, { at, turn }),
};
/** { text } or { problem }; null when it is another tool. */
export async function runMeasureTool(name, args) {
  if (!Object.hasOwn(RUN, name)) return null;
  const answer = await RUN[name](args);
  return answer.problem ? answer : { text: JSON.stringify(answer) };
}
