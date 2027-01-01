// One picture -> a 3D thing, by code and math only: make_from_picture. See photo/GUIDE.md.
import fs from "node:fs";
import path from "node:path";
import { bake, glbOf, sizeOf, stlOf } from "../photo/bake.mjs";
import { findPhotoProblems } from "../photo/check.mjs";
import { makeFromPicture, measureRecipe } from "../photo/make.mjs";
import { readPicture, smaller } from "../photo/read.mjs";
import { sheetOf } from "../photo/show.mjs";
import { isThreeViews, makeFromViews } from "../photo/views.mjs";
import { encodePng } from "./png.mjs";

const PICTURE = /^[\p{L}\p{N}_][\p{L}\p{N}_ .()-]{0,100}\.(png|jpe?g)$/iu;
const MOST = 30 * 1024 * 1024;

export const photoSpecs = (recipeProp) => [
  { name: "make_from_picture", description: "Turn ONE picture of a simple thing or creature (PNG or JPEG, one thing in front of a plain background) into a 3D model: GLB with pictures, closed STL, the recipe, a preview from five sides and a measured match. The person first puts the picture into the output folder; pass its plain name as picture. To mend the result, change the recipe you get back and pass it with the picture: it is measured again. A recipe alone works too. Example: {\"recipe\":{\"kind\":\"photo\",\"name\":\"bowl\",\"palette\":{\"red\":\"#b5402f\"},\"parts\":[{\"name\":\"bowl\",\"form\":\"turn\",\"line\":[[22,0,1],[44,30],[50,60,1]],\"open\":{\"wall\":5,\"floor\":6},\"colour\":\"red\"}]},\"heightCm\":6}",
    inputSchema: { type: "object", properties: {
      picture: { type: "string", description: "Plain name of the picture in the output folder, such as mug.jpg" },
      form: { type: "string", enum: ["turn", "puff", "flat"], description: "Only if it guessed wrongly: turn = round about an upright axis (cup, vase), puff = soft and rounded (animal, tree), flat = like a board" },
      open: { type: "boolean", description: "Only if it guessed wrongly: open at the top like a cup, or closed" },
      holes: { type: "boolean", description: "Only if it guessed wrongly: true = white places inside are holes (a handle), false = they are paint (a belly)" },
      depth: { type: "string", description: "Optional: plain name of a grey depth picture of the same whole picture (near is bright), made by a tool of the person's own; Comet Kit has none" },
      deep: { type: "number", minimum: 0.1, maximum: 4, description: "How thick from front to back, 1 = as its width asks; a picture cannot show this" },
      name: { type: "string", description: "Name of the thing, such as mug" },
      side: { type: "string", description: "Optional: the same thing seen from its left side (it faces left), as its own picture. With side or back given, picture is the front. One wide picture holding front, left side and back works too" },
      back: { type: "string", description: "Optional: the same thing seen from behind, as its own picture" },
      heightCm: { type: "number", minimum: 1, maximum: 100, description: "Height in cm (default 10)" },
      recipe: recipeProp("A picture recipe (kind photo) to make, and to measure when picture is there too"),
    }, additionalProperties: false } },
];

/** The picture in the output folder. A name is never a way out of it: no folders, no links. */
function load(outDir, name) {
  if (typeof name !== "string" || !PICTURE.test(name)) throw new Error('"picture" is the plain name of a PNG or JPEG in the output folder, such as mug.jpg');
  const full = path.join(outDir, name);
  let info;
  try { info = fs.lstatSync(full); } catch { throw new Error(`there is no picture ${name} in the output folder; put it into ${outDir} first`); }
  if (!info.isFile()) throw new Error(`${name} is not a plain picture file`);
  if (info.size > MOST) throw new Error("the picture is over 30 MB; make it smaller first");
  return readPicture(fs.readFileSync(full));
}

const sentence = (err) => `${err.message[0].toUpperCase()}${err.message.slice(1)}`;

function saveViews({ glb, stl, preview, count, triangles, notes }, base, write) {
  const png = encodePng(preview.width, preview.height, preview.rgba);
  const words = {
    glbPath: write(`${base}.glb`, glb).path, stlPath: write(`${base}.stl`, stl).path, previewPngPath: write(`${base}-preview.png`, png).path,
    views: count, triangles, note: "Built from the views, lined up by height. The preview shows front, left side, back, right side and a corner: look at them.", ...(notes.length ? { notes } : {}),
  };
  return { text: JSON.stringify(words), image: png };
}

/** { text, image } or { problem }. `write(fileName, bytes)` saves into the output folder, or the game. */
export async function runPhotoTool(args, outDir, base, write) {
  const { form, open, holes, deep, name, heightCm = 10, recipe: given } = args;
  if (args.picture === undefined && given === undefined) return { problem: "Pass a picture, a recipe, or both." };
  if (typeof heightCm !== "number" || !(heightCm >= 1 && heightCm <= 100)) return { problem: '"heightCm" is a number from 1 to 100.' };
  if (form !== undefined && !["turn", "puff", "flat"].includes(form)) return { problem: '"form" is turn, puff or flat.' };
  for (const [key, v] of Object.entries({ open, holes })) if (v !== undefined && typeof v !== "boolean") return { problem: `"${key}" is true or false.` };
  if (args.depth !== undefined && (given || args.picture === undefined)) return { problem: '"depth" goes with a picture and without a recipe.' };
  if (deep !== undefined && !(typeof deep === "number" && deep >= 0.1 && deep <= 4)) return { problem: '"deep" is a number from 0.1 to 4.' };
  if (name !== undefined && (typeof name !== "string" || name.length > 40)) return { problem: '"name" is a word of at most 40 letters.' };
  if (given !== undefined) { const [bad] = findPhotoProblems(given); if (bad) return { problem: bad }; }
  const several = args.side !== undefined || args.back !== undefined;
  if (several && (args.picture === undefined || given)) return { problem: '"side" and "back" go with a front picture and without a recipe.' };
  let picture = null, made;
  try {
    picture = args.picture === undefined ? null : load(outDir, args.picture);
    if (several || (picture && !given && isThreeViews(picture))) {
      const unused = ["form", "deep", "open", "holes", "depth"].filter((k) => args[k] !== undefined);
      if (unused.length) return { problem: `"${unused.join('", "')}" only works with one picture of one thing; with front, side and back views leave it out.` };
      const pictures = several ? { front: picture, side: args.side === undefined ? undefined : load(outDir, args.side), back: args.back === undefined ? undefined : load(outDir, args.back) } : { wide: picture };
      return saveViews(makeFromViews(pictures, { heightCm }), base, write);
    }
    if (given) made = { recipe: given, ...(picture ? { score: measureRecipe(picture, given) } : {}) };
    else made = makeFromPicture(picture, { form, open, holes, deep, depth: args.depth === undefined ? undefined : load(outDir, args.depth), name: name || path.parse(args.picture).name.slice(0, 40) });
  } catch (err) { return { problem: `${sentence(err)}.` }; }
  const { recipe, score, rounds } = made, baked = bake(recipe), stl = await stlOf(baked, heightCm);
  const sheet = sheetOf(baked, picture && smaller(picture, 320), recipe.pitch ?? 0), png = encodePng(sheet.width, sheet.height, sheet.rgba), size = sizeOf(baked), cm = heightCm / size[1];
  const paths = {
    glbPath: write(`${base}.glb`, glbOf(recipe, baked, heightCm)).path,
    stlPath: write(`${base}.stl`, stl.bytes).path,
    recipePath: write(`${base}_recipe.json`, new TextEncoder().encode(`${JSON.stringify(recipe)}\n`)).path,
    previewPngPath: write(`${base}-preview.png`, png).path,
  };
  const words = {
    ...paths,
    ...(score ? { match: score.total, matchParts: { outline: score.outline, colour: score.colour, light: score.light, form: score.form } } : {}),
    sizeCm: size.map((v) => +(v * cm).toFixed(1)), triangles: baked.reduce((s, n) => s + n.idx.length / 3, 0), printPieces: stl.pieces,
    note: `${score ? "match (0 to 100) compares only the side in the picture. " : ""}The back and the depth are worked out by rule, not seen: look at the preview, and change deep, form or the recipe if they are wrong.`,
    ...(rounds ? { rounds: rounds.map((r) => `${r.kept ? "kept" : "dropped"}: ${r.change}, ${r.match}`) } : {}),
    recipe,
  };
  return { text: JSON.stringify(words), image: png };
}
