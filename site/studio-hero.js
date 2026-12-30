// The Studio's hero: shown walking on a 3D stage, and drawn into a walk sheet and a game
// model for the pack. Loaded only when a hero is wanted.
import { createHeroStage } from "./hero-stage.js";
import { heroSheet, poseHero, rigFor } from "./hero-sheet.js";
import { ALL_MOVES } from "./moves-more.js";
import { groupsOf } from "./part-groups.js";

const WALK = ALL_MOVES.find((m) => m.id === "walk");

export async function openHeroStage(canvas) {
  const stage = await createHeroStage(canvas);
  let showing = null, drawn = null, rig = null, frame = -1;

  function show(item) {
    drawn = stage.show(item.hero, item.look);
    [showing, rig, frame] = [item, rigFor(drawn), -1];
  }

  return {
    show,
    /** Walk on the spot; a new pose only when the sheet would show a new picture. */
    walk(time, still) {
      const next = still ? 0 : Math.floor((time / 1000 / WALK.seconds) * WALK.frames) % WALK.frames;
      if (next === frame) return;
      frame = next;
      poseHero(stage.viewer, rig, drawn, still ? "" : "walk", frame / WALK.frames);
    },
    /** What the pack holds for this hero: { png, meta, glb }. */
    async files(item) {
      const before = showing;
      show(item);
      const { canvas, meta } = heroSheet(stage.viewer, drawn, WALK);
      const glb = stage.cad.toGlb(stage.parts(), { palette: drawn.palette, heightCm: 8, groups: groupsOf(drawn, "balanced") });
      if (before) show(before);
      const png = new Uint8Array(await (await new Promise((done) => canvas.toBlob(done, "image/png"))).arrayBuffer());
      return { png, meta, glb };
    },
  };
}
