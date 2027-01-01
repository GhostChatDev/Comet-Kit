// A clay hero, whole: the form, its light net, its pictures, its bones and its moves.
import { dress } from "./looks.js";
import { gameClips } from "./hero-model.mjs";
import { MORE_MOVES, speedOf } from "./moves-borrowed.js";
import { travelOf } from "./moves-more.js";
import { heldUp } from "./held-up.mjs";
import { pngBytes } from "./png.js";
import { turned } from "./turns.js";
import { bakeClay } from "./clay-bake.mjs";
import { bonesOf, listen, movedBones } from "./clay-bones.mjs";
import { clayGlb } from "./clay-file.mjs";
import { piecesOf } from "./clay-form.mjs";
import { layOut, netOf, patchesOf } from "./clay-net.mjs";

const LAYOUT = 512; // dots: the layout is the same for every size of picture

/** The still body with its bones, all in cells: { body, bones, nets, skin, tall }. `net` is the size of a face. */
export function clayBody(recipe, { net = 1.2, brush } = {}) {
  const body = piecesOf(dress(recipe, "blocks", brush)), family = bonesOf(body);
  const nets = body.pieces.map((piece) => ({ ...patchesOf(netOf(piece, net * (piece.name.startsWith("held") ? 0.7 : piece.name.startsWith("hand") ? 0.7 : 1))), piece }));
  layOut(nets, LAYOUT);
  const skin = { pos: [], nrm: [], tan: [], uv: [], joints: [], weights: [], idx: [] };
  for (const n of nets) {
    const from = skin.pos.length / 3, { joints, weights } = listen(n.piece, n.pos, family);
    for (const v of n.pos) skin.pos.push(v);
    for (const v of n.nrm) skin.nrm.push(v);
    for (let i = 0; i < n.tan.length; i += 3) { // which way round the picture runs: the layout may be a mirror of the skin
      const t = [n.tan[i], n.tan[i + 1], n.tan[i + 2]];
      skin.tan.push(...t, 1);
    }
    for (const v of n.uv) skin.uv.push(v);
    for (const v of joints) skin.joints.push(v);
    for (const v of weights) skin.weights.push(v);
    for (const v of n.idx) skin.idx.push(v + from);
  }
  let low = Infinity, high = -Infinity;
  for (let i = 1; i < skin.pos.length; i += 3) { low = Math.min(low, skin.pos[i]); high = Math.max(high, skin.pos[i]); }
  return { body, family, nets, skin, dots: brush?.dots, tall: high - Math.min(0, low) };
}

/** The moves of a clay hero as bones 30 times a second, what is held kept off the ground and the cape with a life of its own. */
export function clayMoves({ body, family, nets }, more) {
  const { rig } = body, held = nets.filter((n) => n.piece.name.startsWith("held")).map((n) => ({ name: n.piece.name.replace("held", "hand"), position: n.pos }));
  return gameClips(rig, more ? MORE_MOVES : []).map((clip) => {
    const going = clip.play ? speedOf(rig, clip.id) : travelOf(rig, clip.id, clip.frames).reduce((a, b) => a + b, 0) / clip.seconds;
    return { id: clip.id, loop: clip.loop, going, ...movedBones(body, family, heldUp(rig, held, clip, { least: Boolean(clip.play) }), going) };
  });
}

/** Where the skin is when the bones are so: positions like skin.pos, or `list` = "nrm": the way it looks there. */
export function skinIn(skin, { bones }, pose, list = "pos") {
  const from = skin[list], move = list === "pos" ? 1 : 0;
  const moves = bones.map(({ name, pivot }) => { const { m, p } = pose[name], b = turned(m, pivot); return [...m.flat(), ...p.map((v, i) => v - b[i])]; }), out = new Float32Array(skin.pos.length);
  for (let i = 0; i < out.length / 3; i += 1) for (let k = 0; k < 4; k += 1) {
    const w = skin.weights[i * 4 + k];
    if (!w) continue;
    const m = moves[skin.joints[i * 4 + k]], [x, y, z] = [from[i * 3], from[i * 3 + 1], from[i * 3 + 2]];
    for (let r = 0; r < 3; r += 1) out[i * 3 + r] += w * (m[r * 3] * x + m[r * 3 + 1] * y + m[r * 3 + 2] * z + move * m[9 + r]);
  }
  return out;
}

/** The GLB of a made hero: { glb, speeds, heightM }. `height` in metres, else 2.5 cm to a cell. */
export async function clayFile(recipe, made, pictures, moves, height) {
  const cell = height ? height / made.tall : 0.025, [x, , z] = made.body.rig.joints[0].pivot, middle = [x, z], // the hero stands over the middle of his file, and turns on the spot
    { size } = pictures;
  const pngs = await Promise.all(["base", "normal", "orm"].map((k) => pngBytes({ rgba: pictures[k], width: size, height: size })));
  return {
    glb: clayGlb(`${recipe.name} clay`, made.skin, made.family.bones, moves, pngs, { cell, middle }), heightM: Math.round(made.tall * cell * 100) / 100,
    speeds: Object.fromEntries(moves.filter((m) => m.going).map((m) => [m.id, Math.round(m.going * cell * 100) / 100])),
  };
}

/** { glb, speeds, heightM, moves, triangles, bones, pictures, made } for a hero recipe. */
export async function clayHero(recipe, { height, more = false, size = 1024 } = {}) {
  const made = clayBody(recipe), pictures = bakeClay(made.nets, size), moves = clayMoves(made, more), file = await clayFile(recipe, made, pictures, moves, height);
  return { ...file, moves, triangles: made.skin.idx.length / 3, bones: made.family.bones.length, pictures, made };
}
