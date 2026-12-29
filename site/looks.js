// A hero's look: the same hero drawn as big blocks, small cubes, or as before. Pure: recipes in, recipes out.
// The hero itself (words, colours, swaps) is always the plain recipe; a look only draws it.
import { blockHero } from "./block-hero.js";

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

/** The recipe to draw and save for this look. Block recipes have `unit` small cells to one cell of the hero. */
export function dress(hero, look) {
  if (look === "voxels") return { ...blockHero(hero), voxel: true };
  if (look !== "blocks") return { ...hero, parts: hero.parts.filter((p) => !BLOCK_ONLY.includes(p.name)) };
  return blockHero(hero);
}
