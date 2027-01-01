// The hero stage of Make and Moves: any hero, in any look, drawn big.
import { createViewer } from "./three-scene.mjs";
import { loadEngine } from "./hero-engine.js";
import { createClay } from "./clay-stage.js";
import { dress } from "./looks.js";

export async function createHeroStage(canvas) {
  const { M, cad } = await loadEngine();
  const viewer = createViewer(canvas, { stage: true });
  const clay = createClay(viewer);
  let parts = [];
  /** Show this hero. `keepView` changes it without turning it back; `brush` is its paint. */
  function show(hero, look, { brush, ...options } = {}) {
    clay.stop();
    const drawn = dress(hero, look, brush);
    const built = cad.buildParts(M, drawn);
    parts.forEach((p) => p.solid.delete());
    parts = built;
    viewer.setModel(parts, drawn, options);
    return drawn;
  }
  return { viewer, show, clay, M, cad, parts: () => parts };
}
