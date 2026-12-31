// A clay hero, whole: the form, its light net, its pictures, its bones and its moves.
import { dress } from "../site/looks.js";
import { gameClips } from "../site/hero-model.mjs";
import { MORE_MOVES, speedOf } from "../site/moves-borrowed.js";
import { travelOf } from "../site/moves-more.js";
import { heldUp } from "../site/held-up.mjs";
import { turned } from "../site/turns.js";
import { bakeClay } from "./bake.mjs";
import { bonesOf, listen, movedBones } from "./bones.mjs";
import { clayGlb } from "./file.mjs";
import { piecesOf } from "./form.mjs";
import { layOut, netOf, patchesOf } from "./net.mjs";

/** The still body with its bones, all in cells: { body, bones, nets, skin, tall }. `net` is the size of a face, `size` of the picture. */
export function clayBody(recipe, { net = 1.2, size = 1024 } = {}) {
  const body = piecesOf(dress(recipe, "blocks")), family = bonesOf(body);
  const nets = body.pieces.map((piece) => ({ ...patchesOf(netOf(piece, piece.name.startsWith("held") ? net * 0.7 : net)), piece }));
  layOut(nets, size);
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
  return { body, family, nets, skin, tall: high - Math.min(0, low) };
}

/** The moves of a clay hero as bones 30 times a second, what is held kept off the ground and the cape with a life of its own. */
export function clayMoves({ body, family, nets }, more) {
  const { rig } = body, held = nets.filter((n) => n.piece.name.startsWith("held")).map((n) => ({ name: n.piece.name.replace("held", "hand"), position: n.pos }));
  return gameClips(rig, more ? MORE_MOVES : []).map((clip) => {
    const going = clip.play ? speedOf(rig, clip.id) : travelOf(rig, clip.id, clip.frames).reduce((a, b) => a + b, 0) / clip.seconds;
    return { id: clip.id, loop: clip.loop, going, ...movedBones(body, family, heldUp(rig, held, clip), going) };
  });
}

/** Where the skin is when the bones are so: positions like skin.pos, or `list` = "nrm": the way it looks there. */
export function skinIn(skin, { bones }, pose, list = "pos") {
  const from = skin[list], move = list === "pos" ? 1 : 0;
  const moves = bones.map(({ name, pivot }) => { const { m, p } = pose[name], b = turned(m, pivot); return [...m.flat(), ...p.map((v, i) => v - b[i])]; }), out = new Float32Array(skin.pos.length);
  for (let i = 0; i < out.length / 3; i += 1) for (let k = 0; k < 2; k += 1) {
    const w = skin.weights[i * 4 + k];
    if (!w) continue;
    const m = moves[skin.joints[i * 4 + k]], [x, y, z] = [from[i * 3], from[i * 3 + 1], from[i * 3 + 2]];
    for (let r = 0; r < 3; r += 1) out[i * 3 + r] += w * (m[r * 3] * x + m[r * 3 + 1] * y + m[r * 3 + 2] * z + move * m[9 + r]);
  }
  return out;
}

/** { glb, moves, triangles, bones, heightM, speeds, made } for a hero recipe. */
export function clayHero(recipe, { height, more = false, size, net } = {}) {
  const made = clayBody(recipe, { size, net }), pictures = bakeClay(made.nets, size ?? 1024), moves = clayMoves(made, more), cell = height ? height / made.tall : 0.025;
  const middle = made.body.rig.joints[0].pivot[0], glb = clayGlb(`${recipe.name} clay`, made.skin, made.family.bones, moves, pictures, { cell, middle });
  const speeds = Object.fromEntries(moves.filter((m) => m.going).map((m) => [m.id, Math.round(m.going * cell * 100) / 100]));
  return { glb, moves, triangles: made.skin.idx.length / 3, bones: made.family.bones.length, heightM: Math.round(made.tall * cell * 100) / 100, speeds, pictures, made };
}
