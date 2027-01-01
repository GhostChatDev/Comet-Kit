// The tools that let an AI see and mend what it made: look, change_part and get_guide.
import { exportRecipe } from "../site/recipe-export.js";
import { directionSheet } from "../site/lit-still.js";
import { changePart } from "../site/recipe-change.js";
import { findProblems } from "./validate.mjs";
import { encodePng } from "./png.mjs";
import { isPart, lookAtPart } from "./tools_part.mjs";
import { changePixelPart, isPixel, lookAtPixel } from "./tools_pixel.mjs";

const GRASS = [134, 171, 92];

export const lookSpecs = (recipeProp) => [
  { name: "get_guide", description: "Get the recipe rules and how to make a thing well. Read this before writing your first recipe; kind part is for machine parts in millimetres, kind pixel for 2D pixel art, kind photo for a picture turned into 3D, kind object for any 3D object with make_thing, kind place for terrain, places and backgrounds with make_place, kind everything to choose the right maker for a sentence. Example: {\"kind\":\"part\"}", inputSchema: { type: "object", properties: { kind: { type: "string", enum: ["thing", "part", "pixel", "photo", "object", "everything", "place"] } }, additionalProperties: false } },
  { name: "look", description: "See a recipe from all sides as the viewer draws it (lit, with shadow). Always look after making or changing something, then fix what is weak. Example: {\"recipe\":{\"name\":\"gem\",\"size\":[8,8,8],\"palette\":{\"blue\":\"#3f6fa8\"},\"parts\":[{\"name\":\"gem\",\"shape\":\"sphere\",\"at\":[1,1,1],\"size\":[6,6,6],\"colour\":\"blue\"}]},\"hour\":12}", inputSchema: { type: "object", properties: { recipe: recipeProp("The recipe to look at"), hour: { type: "number", minimum: 0, maximum: 24, description: "Time of day; 21 shows glowing windows at night" }, state: { type: "string", description: "Only this state, such as ripe" } }, required: ["recipe"], additionalProperties: false } },
  { name: "change_part", description: "Change the words of ONE named part (colour, size, at, ...) and get the whole new recipe back; every other part stays. Works on 3D and pixel recipes. Example: {\"recipe\":{\"name\":\"hut\",\"size\":[8,8,8],\"palette\":{\"red\":\"#b5402f\",\"blue\":\"#3f6fa8\"},\"parts\":[{\"name\":\"roof\",\"shape\":\"box\",\"at\":[1,1,1],\"size\":[6,6,6],\"colour\":\"red\"}]},\"part\":\"roof\",\"changes\":{\"colour\":\"blue\"}}", inputSchema: { type: "object", properties: { recipe: recipeProp("The recipe to change"), part: { type: "string", description: "Name of the part; roof#2 is the second piece called roof" }, changes: { type: "object", description: "New words for the part; null takes a word away" } }, required: ["recipe", "part", "changes"], additionalProperties: false } },
];

/** Pictures side by side and above one another, from directionSheet() rows of one size. */
function stack(sheets) {
  const data = new Uint8ClampedArray(sheets.reduce((sum, s) => sum + s.data.length, 0));
  let at = 0;
  for (const s of sheets) { data.set(s.data, at); at += s.data.length; }
  return { data, width: sheets[0].width, height: sheets.reduce((sum, s) => sum + s.height, 0) };
}

/** The picture an AI is shown: two rows of four directions, or one row per state. */
export function lookPicture(recipe, { hour = 12, state = null } = {}) {
  const made = exportRecipe(recipe);
  const across = Math.hypot(made.meta.slice_w, made.meta.slice_h);
  const tall = across * made.meta.squash + made.meta.count * made.meta.spacing;
  const scale = Math.max(1, Math.min(8, Math.floor(280 / Math.max(across, tall))));
  const options = { directions: 4, scale, hour, background: GRASS };
  const states = made.meta.states ?? {};
  if (state !== null) return directionSheet(made, { ...options, frames: [states[state]], start: 0.35 });
  if (Object.keys(states).length) return directionSheet(made, { ...options, frames: Object.values(states), start: 0.35 });
  return stack([directionSheet(made, { ...options, start: 0.35 }), directionSheet(made, { ...options, start: 0.35 + Math.PI / 4 })]);
}

/** null when `name` is not one of these tools, else { text, image? } or { problem }. */
export function runLookTool(name, args, rulesText, guideOf) {
  if (name === "get_guide" && ![undefined, "thing", "part", "pixel", "photo", "object", "everything", "place"].includes(args.kind)) return { problem: `There is no guide kind ${JSON.stringify(args.kind)}; the kinds are thing, part, pixel, photo, object, everything, place.` };
  if (name === "get_guide") return { text: ["part", "pixel", "photo", "object", "everything", "place"].includes(args.kind) ? guideOf(args.kind) : rulesText() };
  if (name === "look" && isPixel(args.recipe)) return lookAtPixel(args.recipe, true);
  if (name === "look" && isPart(args.recipe)) return lookAtPart(args.recipe);
  if (name === "look") {
    const problems = findProblems(args.recipe);
    if (problems.length) return { problem: problems[0] };
    const hour = args.hour ?? 12;
    if (typeof hour !== "number" || !(hour >= 0 && hour <= 24)) return { problem: '"hour" is a number from 0 to 24.' };
    const state = args.state ?? null;
    if (state !== null && !(args.recipe.states ?? []).includes(state)) return { problem: `There is no state "${state}" in this recipe.` };
    const picture = lookPicture(args.recipe, { hour, state });
    const states = args.recipe.states?.length && state === null ? `one row per state (${args.recipe.states.join(", ")})` : "four sides, then the four corners";
    return {
      image: encodePng(picture.width, picture.height, picture.data),
      text: `Seen from ${state === null ? states : `four sides in the state ${state}`}, the front first. Look for parts that float, are hidden, stick out or are too thin, and for colours that run together.`,
    };
  }
  if (name === "change_part" && isPixel(args.recipe)) return changePixelPart(args.recipe, args.part, args.changes);
  if (name === "change_part") {
    const { recipe, problems } = changePart(args.recipe, args.part, args.changes);
    return recipe ? { text: JSON.stringify(recipe) } : { problem: problems[0] };
  }
  return null;
}
