// Kneads a clay hero away from the page, so the phone can still be touched. It is asked { id, kind, recipe, height, brush }; brush is the paint on it.
// "make" answers twice: the whole hero with quick pictures, then the fine pictures. "file" answers with the GLB.
import { bakeClay } from "./clay-bake.mjs";
import { openBrush } from "./brush-paint.mjs";
import { clayBody, clayFile, clayMoves } from "./clay-make.mjs";

let kept = null; // the last hero: { key, made, moves, fine }

function heroFor(recipe, brush) {
  const key = JSON.stringify([recipe, brush]);
  if (kept?.key !== key) {
    const made = clayBody(recipe, { brush: openBrush(brush) });
    kept = { key, made, moves: clayMoves(made, true), fine: null };
  }
  return kept;
}

/** A move as one list of numbers: for each pose and each bone its turn (9) and its place (3). */
function flat({ id, loop, times, poses }, bones) {
  const data = new Float32Array(poses.length * bones.length * 12);
  poses.forEach((pose, f) => bones.forEach(({ name }, b) => { const { m, p } = pose[name]; data.set([...m[0], ...m[1], ...m[2], ...p], (f * bones.length + b) * 12); }));
  return { id, loop, seconds: times.at(-1), poses: poses.length, data };
}

self.onmessage = async ({ data: { id, kind, recipe, height, brush = null } }) => {
  try {
    const hero = heroFor(recipe, brush), { made, moves } = hero, bones = made.family.bones;
    if (kind === "file") {
      hero.fine ||= bakeClay(made.nets, 1024, made.dots);
      const { glb, speeds } = await clayFile(recipe, made, hero.fine, moves, height);
      return self.postMessage({ id, glb, speeds }, [glb.buffer]);
    }
    const skin = Object.fromEntries(Object.entries(made.skin).map(([k, v]) => [k, k === "idx" ? new Uint32Array(v) : k === "joints" ? new Uint16Array(v) : new Float32Array(v)]));
    self.postMessage({ id, skin, bones: bones.map(({ name, pivot }) => ({ name, pivot })), moves: moves.map((m) => flat(m, bones)), pictures: bakeClay(made.nets, 512, made.dots) });
    hero.fine ||= bakeClay(made.nets, 1024, made.dots);
    return self.postMessage({ id, pictures: hero.fine });
  } catch (err) {
    return self.postMessage({ id, problem: err.message });
  }
};
