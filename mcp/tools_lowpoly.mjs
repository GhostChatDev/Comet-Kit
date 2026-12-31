// A low-poly person with bones and moves from a few words: make_lowpoly. See site/lowpoly/GUIDE.md.
import { LIBRARY, byName } from "../site/lowpoly/library.mjs";
import { build, posed, PERSON } from "../site/lowpoly/make.mjs";
import { fromWords } from "../site/lowpoly/words.mjs";
import { personGlb } from "../site/lowpoly/glb.mjs";
import { drawModel } from "../tools/model_picture.mjs";
import { encodePng } from "./png.mjs";

export const lowpolySpecs = [
  { name: "make_lowpoly", description: "Make a low-poly game character (flat facets, bones, idle, walk, run, jump, strike, dash, hurt and win) as a GLB, with a picture from three sides. Say who with words (colours, woman or man, sword, staff, hood, hat, cape, beard), or pick one from the library with who. Example: {\"words\":\"red witch with a sword\"}",
    inputSchema: { type: "object", properties: {
      words: { type: "string", description: "Plain English, such as \"blue ninja\" or \"old sage, green robe, no hat\"; words that change nothing are listed back in leftOut" },
      who: { type: "string", enum: LIBRARY.map((r) => r.name), description: "Or a ready person from the library" },
      height: { type: "number", minimum: 0.2, maximum: 10, description: `Height to the crown in metres (default ${PERSON})` },
    }, additionalProperties: false } },
];

const VIEWS = [0.45, 1.571, 3.142], WIDE = 300, HIGH = 480, PAPER = [226, 229, 233];

/** Front corner, side and back in one picture. */
function sheet(meshes) {
  const width = WIDE * VIEWS.length, rgba = new Uint8Array(width * HIGH * 4);
  for (let i = 0; i < rgba.length; i += 4) rgba.set([...PAPER, 255], i);
  VIEWS.forEach((yaw, n) => {
    const view = drawModel(meshes, { width: WIDE, height: HIGH, yaw, pitch: 0.08, fine: 2 });
    for (let y = 0; y < HIGH; y += 1) for (let x = 0; x < WIDE; x += 1) {
      const from = (y * WIDE + x) * 4, to = (y * width + n * WIDE + x) * 4, share = view[from + 3] / 255;
      for (let k = 0; k < 3; k += 1) rgba[to + k] = Math.round(view[from + k] * share + rgba[to + k] * (1 - share));
    }
  });
  return encodePng(width, HIGH, rgba);
}

/** The name a call asks for, before anything is made. */
export const lowpolyName = (args) => args.who ?? fromWords(args.words).recipe?.name ?? "person";

/** { text, image } or { problem }. `write(fileName, bytes)` saves into the output folder, or the game. */
export async function runLowpolyTool(args, base, write) {
  const { words, who, height = PERSON } = args;
  if ((words === undefined) === (who === undefined)) return { problem: 'Pass "words" or "who", one of the two.' };
  if (words !== undefined && (typeof words !== "string" || words.length > 200)) return { problem: '"words" is a text of at most 200 letters.' };
  if (!(typeof height === "number" && height >= 0.2 && height <= 10)) return { problem: '"height" is a number of metres from 0.2 to 10.' };
  let recipe, understood, leftOut = [];
  if (who !== undefined) {
    recipe = byName(who);
    if (!recipe) return { problem: `"who" is one of ${LIBRARY.map((r) => r.name).join(", ")}.` };
    understood = [recipe.title];
  } else {
    ({ recipe, understood, leftOut } = fromWords(words));
    if (!recipe) return { problem: 'I did not understand those words; try "blue ninja" or "old sage with a sword".' };
  }
  const model = build(recipe), made = await personGlb(model, { height }), png = sheet(posed(model));
  const text = {
    glbPath: write(`${base}.glb`, made.glb).path, previewPngPath: write(`${base}-preview.png`, png).path,
    made: understood, ...(leftOut.length ? { leftOut } : {}),
    triangles: made.triangles, bones: made.bones, moves: made.moves, metresPerSecond: made.speed, heightM: height,
    note: "Low-poly facets with one small colour picture inside the GLB. In Godot the moves that go round end in -loop.",
  };
  return { text: JSON.stringify(text), image: png };
}
