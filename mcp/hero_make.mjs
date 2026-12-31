// The maker for block and voxel heroes: a GLB with its moves, or for a 2D game a sheet of every move.
import { modelOf, drawnOf } from "../tools/make_models.mjs";
import { drawModel, reachOf } from "../tools/model_picture.mjs";
import { ALL_MOVES, movePose } from "../site/moves-more.js";
import { transformsOf } from "../site/rig.js";
import { heldUp } from "../site/held-up.mjs";
import { encodePng } from "./png.mjs";
import { writeFrames } from "./godot_frames.mjs";
import { enlarged } from "./tools_pixel.mjs";

const REMI_TALL = 1.6; // metres: what Remi's adventure makes room for
const MOST_FRAMES = 12; // enough for a sprite, and the sheet of a big hero stays under 4096 px
const SIDE = { yaw: -1.25, pitch: 0.12 }; // from the side, a little of the face: the hero looks right

/** { files: [[ending, bytes, key in the answer]], about, image } */
export async function makeBoxHero(look, recipe, { game, height, name, res, more }) {
  if (game === "2d") return sheetHero(look, recipe, { height, name, res });
  const made = await modelOf(recipe, look, { game, height: height ?? (game === "remi-adventure" ? REMI_TALL : undefined), more });
  const glb = res ? res(`${name}.glb`) : "";
  const use = game === "remi-adventure"
    ? `In the game's game/data.gd set BODY = "${glb || `res://art/${name}.glb`}"${glb ? "" : " after you copy the GLB there"}, then run the game's check.`
    : "Open it in Godot: idle, walk and run go round, the other moves play once. It looks to +z.";
  // The borrowed moves say themselves how fast they go over the ground.
  const speeds = more ? { metresASecond: made.speeds, moreMoves: "calm, stroll, jog, sprint and sneak go round too; metresASecond is how fast to move the hero with them so its feet do not slide" } : {};
  return {
    files: [[".glb", made.glb, "glbPath"]],
    about: { moves: made.moves, heightM: made.size[1], triangles: made.triangles, sizeBytes: made.glb.length, ...speeds, use },
    image: made.picture,
  };
}

// The meshes with their parts where the pose puts them.
function posed(meshes, rig, pose) {
  const all = transformsOf(rig, pose);
  return meshes.map(({ name, position, color }) => {
    const { m, t } = all[rig.of[name]], out = new Float32Array(position.length);
    for (let v = 0; v < position.length; v += 3) {
      for (let r = 0; r < 3; r += 1) out[v + r] = m[r][0] * position[v] + m[r][1] * position[v + 1] + m[r][2] * position[v + 2] + t[r];
    }
    return { position: out, color };
  });
}

// One row for each move, seen from the side; every cell has the feet at the same place.
async function sheetHero(look, recipe, { height = 96, name, res }) {
  const { meshes, rig } = await drawnOf(recipe, look);
  const moves = ALL_MOVES.map((m) => ({ ...m, frames: Math.min(MOST_FRAMES, m.frames) }));
  const rows = moves.map((move) => {
    const { pose } = heldUp(rig, meshes, { frames: move.frames, pose: (t) => movePose(rig, move.id, t) });
    return Array.from({ length: move.frames }, (_, f) => posed(meshes, rig, pose(f / move.frames)));
  });
  const stand = reachOf(rows[0][0], SIDE), scale = height / (stand[1][1] - stand[0][1]);
  const [low, high] = reachOf(rows.flat(2), SIDE);
  const feet = reachOf([{ position: Float32Array.from(rig.joints[0].pivot) }], SIDE)[0][0];
  const middle = [feet, (low[1] + high[1]) / 2];
  const cell = [2 * Math.ceil(Math.max(high[0] - middle[0], middle[0] - low[0]) * scale) + 4, Math.ceil((high[1] - low[1]) * scale) + 4];
  const width = cell[0] * Math.max(...moves.map((m) => m.frames)), tall = cell[1] * moves.length;
  if (width > 4096 || tall > 4096) throw new Error(`The sheet would be ${width} x ${tall} px, over 4096; give a smaller "height".`);
  const rgba = new Uint8Array(width * tall * 4);
  rows.forEach((frames, row) => frames.forEach((pose, column) => {
    const one = drawModel(pose, { width: cell[0], height: cell[1], ...SIDE, fine: 1, frame: { scale, middle } });
    for (let y = 0; y < cell[1]; y += 1) rgba.set(one.subarray(y * cell[0] * 4, (y + 1) * cell[0] * 4), ((row * cell[1] + y) * width + column * cell[0]) * 4);
  }));
  const meta = {
    kind: "pixel", name: recipe.name, cell, pivot: [cell[0] / 2, Math.round(cell[1] / 2 + (middle[1] - stand[0][1]) * scale)], tile: false,
    rows: moves.map((m, i) => ({ view: null, clip: m.id, y: i * cell[1], frames: m.frames, fps: Math.round((m.frames / m.seconds) * 10) / 10 })),
  };
  const files = [[".png", encodePng(width, tall, rgba), "pngPath"], [".json", new TextEncoder().encode(`${JSON.stringify(meta, null, 1)}\n`), "jsonPath"]];
  const frames = writeFrames(meta, name, res ? res(`${name}.png`) : `res://${name}.png`, (file, bytes) => (files.push([".tres", bytes, "tresPath"]), { path: file }));
  delete frames.tresPath;
  const first = new Uint8Array(cell[0] * cell[1] * 4);
  for (let y = 0; y < cell[1]; y += 1) first.set(rgba.subarray(y * width * 4, (y * width + cell[0]) * 4), y * cell[0] * 4);
  const use = `Give an AnimatedSprite2D this SpriteFrames, texture filter Nearest, centered off and offset [${-meta.pivot[0]}, ${-meta.pivot[1]}]; flip_h to look left.${res ? "" : " Keep the sheet and the .tres together in the game's root folder."}`;
  return { files, about: { moves: ALL_MOVES.map((m) => m.id), ...frames, cell, pivot: meta.pivot, use }, image: enlarged({ width: cell[0], height: cell[1], rgba: first }) };
}
