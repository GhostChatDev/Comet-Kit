// The files the workshop saves. Pure: the 3D tools come in as `cad` = { buildParts, toGlb, toStl }.
import { zipBytes } from "./zip.js";
import { slug } from "./part-groups.js";
import { heroGlb } from "./hero-model.mjs";

const free = (parts) => parts.forEach((p) => p.solid.delete());

/** The parts of one group in their full shape: only its own parts and the cuts are built. */
export function groupParts(cad, M, recipe, group) {
  const parts = recipe.parts.filter((p) => p.cut || group.names.includes(p.name));
  return cad.buildParts(M, { ...recipe, parts });
}

/** How tall the whole hero is in voxels: the size every saved part is measured against. */
export function heroHeight(cad, M, recipe) {
  const parts = cad.buildParts(M, recipe);
  const boxes = parts.filter((p) => !p.solid.isEmpty()).map((p) => p.solid.boundingBox());
  free(parts);
  return Math.max(...boxes.map((b) => b.max[2])) - Math.min(...boxes.map((b) => b.min[2]));
}

/** Safe file names (no paths, no capitals), numbered where two would be the same. */
export function safeNames(labels, taken = []) {
  const seen = new Set(taken);
  return labels.map((label) => {
    let name = slug(label);
    for (let n = 2; seen.has(name); n += 1) name = `${slug(label)}-${n}`;
    seen.add(name);
    return name;
  });
}

/** GLB or STL bytes of one group, at the size and place it has on the hero. */
export function onePart(cad, M, recipe, group, kind, { heightCm = 8, reference = heroHeight(cad, M, recipe) } = {}) {
  const parts = groupParts(cad, M, recipe, group);
  try {
    return kind === "stl"
      ? cad.toStl(M, parts, { heightCm, reference }).bytes
      : cad.toGlb(parts, { palette: recipe.palette, heightCm, reference });
  } finally { free(parts); }
}

/** One ZIP: each group as a GLB, hero.glb with the groups as parent nodes, hero-moves.glb with joints
 * and every move for a game, and the recipe. */
export function allParts(cad, M, recipe, groups, { heightCm = 8 } = {}) {
  const names = safeNames(groups.map((g) => g.label), ["hero", "hero-moves"]);
  const reference = heroHeight(cad, M, recipe); // once: building the whole hero is the slow step
  const files = groups.map((group, i) => ({ name: `${names[i]}.glb`, bytes: onePart(cad, M, recipe, group, "glb", { heightCm, reference }) }));
  // The hero together: trimmed parts, so no two faces lie on each other.
  const hero = cad.buildParts(M, recipe);
  files.push({ name: "hero.glb", bytes: cad.toGlb(hero, { palette: recipe.palette, heightCm, groups }) });
  files.push({ name: "hero-moves.glb", bytes: heroGlb(hero, recipe, { tall: heightCm / 100 }).glb }); // the same size
  free(hero);
  files.push({ name: `${slug(recipe.name)}.json`, bytes: new TextEncoder().encode(JSON.stringify(recipe.source || recipe, null, 1)) }); // a look is not part of the hero
  return zipBytes(files);
}
