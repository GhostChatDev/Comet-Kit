// The standing picture for painting by hand. Only a piece that got other paint is painted anew, so a stroke is there soon.
import { readRecipe, writeRecipe } from "./recipe.js";
import { person } from "./person.js";
import { layers, stackUp } from "./stack.js";
import { together } from "./touch.js";

const HEAD = ["back hair", "head", "beard", "face", "hair", "hat"], HANDS = ["hands", "grip"];
const touches = (piece, { on }) => (together(on) ? (on.endsWith("hand") ? HANDS : HEAD).includes(piece) : on.startsWith(`${piece}/`));
let base = "", kept = new Map();

/** at = [x, y, wide, high] of the board, in the figure's own units; wide = dots. Returns { rgba, w, h }. */
export function handPicture(text, at, wide) {
  const recipe = readRecipe(text), now = JSON.stringify([writeRecipe({ ...recipe, paint: [] }), at, wide]), figure = person(recipe);
  if (now !== base) { for (const { canvas } of kept.values()) canvas.width = 0; kept = new Map(); base = now; }
  const list = figure.pieces.map(({ name }) => {
    const key = JSON.stringify(recipe.paint.filter((one) => touches(name, one))), old = kept.get(name); if (old?.key === key) return old;
    if (old) old.canvas.width = 0;
    const one = { key, ...layers(figure, wide, { only: [name], at })[0] }; kept.set(name, one); return one;
  });
  const all = stackUp(list), { width: w, height: h } = all, rgba = all.getContext("2d").getImageData(0, 0, w, h).data; all.width = 0;
  return { rgba, w, h };
}
