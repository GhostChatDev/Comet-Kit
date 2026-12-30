// The hero stage of Make and Moves: any hero, in any look, drawn big.
import { createViewer } from "./three-scene.mjs";
import { loadEngine } from "./hero-engine.js";
import { dress } from "./looks.js";

export async function createHeroStage(canvas) {
  const { M, cad } = await loadEngine();
  const viewer = createViewer(canvas, { stage: true });
  let parts = [];
  /** Show this hero. `keepView` changes it without turning it back. */
  function show(hero, look, options) {
    const drawn = dress(hero, look);
    const built = cad.buildParts(M, drawn);
    parts.forEach((p) => p.solid.delete());
    parts = built;
    viewer.setModel(parts, drawn, options);
    return drawn;
  }
  return { viewer, show, M, cad, parts: () => parts };
}
