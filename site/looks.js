// A hero's look: the same hero drawn as big blocks, small cubes, or as before. Pure: recipes in, recipes out.
// The hero itself (words, colours, swaps) is always the plain recipe; a look only draws it.
import { blockHero } from "./block-hero.js";
import { bricked } from "./brick-look.js";
import { figure } from "./figure.js";
import { withBrush } from "./brush-paint.mjs";

// Beside Clay. All but the bricks have a body, a face and hair of their own (figure.js).
export const MORE_LOOKS = [{ id: "pixel", label: "Pixelated" }, { id: "round", label: "Round" }, { id: "lowpoly", label: "Low poly" },
  { id: "smooth", label: "3D" }, { id: "anime", label: "Anime" }, { id: "bricks", label: "Bricks" }];

export const LOOKS = [{ id: "blocks", label: "Blocks" }, { id: "voxels", label: "Voxels" }, { id: "classic", label: "Classic" }];
const BLOCK_ONLY = ["sword", "shield", "tool"]; // held things the classic hero never had

/** A knight made from words carries a sword and a shield, when its hands are free. */
export function withSword(recipe) {
  const has = (...names) => recipe.parts.some((p) => names.includes(p.name));
  if (!has("helm") || has("staff", ...BLOCK_ONLY)) return recipe;
  const parts = [...recipe.parts];
  const at = parts.findIndex((p) => p.name === "cape" || p.name === "hair");
  parts.splice(at < 0 ? parts.length : at, 0,
    { name: "sword", shape: "box", at: [25, 16, 8], size: [1, 2, 16], colour: "metal" },
    { name: "shield", shape: "box", at: [5, 16, 10], size: [1, 7, 9], colour: "cape" });
  return { ...recipe, parts };
}

/** The recipe to draw and save for this look. Block recipes have `unit` small cells to one cell of the hero.
 *  `brush` (openBrush of brush-paint.mjs) is what the paintbrush has put on it. */
export const dress = (hero, look, brush) => (brush ? withBrush(drawnIn(hero, look), brush) : drawnIn(hero, look));

function drawnIn(hero, look) {
  const style = { pixel: "pixel", round: "round", lowpoly: "lowpoly", smooth: "real", anime: "anime" }[look]; // these have a body of their own
  if (style && ["leg_l", "shin_l"].every((n) => hero.parts.some((p) => p.name === n))) return figure(hero, style);
  if (style || look === "bricks") return look === "bricks" ? bricked(blockHero(hero)) : blockHero(hero);
  if (look === "voxels") return { ...blockHero(hero), voxel: true };
  if (look !== "blocks") return { ...hero, parts: hero.parts.filter((p) => !BLOCK_ONLY.includes(p.name)) };
  return blockHero(hero);
}

/** What a hero keeps of the look with this id. Clay is worked over the blocks; an older page leaves out a look it does not know and shows blocks. */
export const lookOf = (id) => (id === "clay" ? { look: "blocks", clay: true } : { look: id, clay: false });
/** The id of the look a kept hero is in. */
export const lookIn = (hero) => (hero.clay ? "clay" : hero.look);
/** The look that is one soft skin, made by the clay worker. */
export const isSoft = (id) => id === "clay";
/** The look on the stage: a soft one is painted on its blocks, and worked again after. */
export const lookNow = (hero, painting) => (painting && isSoft(lookIn(hero)) ? "blocks" : lookIn(hero));
