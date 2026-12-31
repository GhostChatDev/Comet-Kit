// The maker of the clay look for make_hero: the GLB, what is in it, and a picture from the front and from behind.
import { encodePng } from "../mcp/png.mjs";
import { sideBySide, viewBaked } from "../photo/show.mjs";
import { clayHero, skinIn } from "../site/clay-make.mjs";

/** The clay hero as a picture: in the given pose, or standing. */
export function clayPicture({ made, pictures }, views, { pose, size = 512 } = {}) {
  const tan = made.skin.tan.filter((_, i) => i % 4 < 3), still = { ...made.skin, tan }, put = (list) => (pose ? skinIn(still, made.family, pose, list) : Float32Array.from(still[list])), uv = made.skin.uv.map((v, i) => (i % 2 ? 1 - v : v));
  const net = { ...still, pos: put("pos"), nrm: put("nrm"), tan: put("tan"), uv, pictures, part: {} };
  return sideBySide(views.map(([yaw, pitch]) => ({ width: size, height: size, rgba: viewBaked([net], { yaw, pitch, size }) })));
}

/** { files: [[ending, bytes, key in the answer]], about, image }, like the makers in mcp/hero_make.mjs. */
export async function makeClayHero(recipe, { height, name, more }) {
  const hero = await clayHero(recipe, { height, more }), { width, height: tall, rgba } = clayPicture(hero, [[-30, 12], [150, 12]]);
  const cloth = hero.made.family.chain ? " The cloth on its back swings by itself, inside the moves." : "";
  return {
    files: [[".glb", hero.glb, "glbPath"]], image: encodePng(width, tall, rgba),
    about: {
      moves: hero.moves.map((m) => m.id), bones: hero.bones, heightM: hero.heightM, triangles: hero.triangles, sizeBytes: hero.glb.length, metresASecond: hero.speeds,
      use: `Open it in Godot: ${hero.moves.filter((m) => m.loop).map((m) => m.id).join(", ")} go round, the other moves play once. One soft skin on bones, it looks to +z. metresASecond is how fast to move the hero so its feet do not slide.${cloth}`,
    },
  };
}
