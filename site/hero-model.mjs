// A hero's built parts as a game model with all its moves. The Make page and the ready models use
// this same code, so a hero saved on the page moves like the ones in models/.
import * as THREE from "./vendor/three/three.bundle.min.js";
import { partGeometry, mergeGeometry } from "./part-geometry.mjs";
import { colourHex } from "./recipe-voxels.js";
import { ALL_MOVES, LOOPS, movePose, travelOf } from "./moves-more.js";
import { rigFor } from "./hero-sheet.js";
import { heldUp } from "./held-up.mjs";
import { glbOf, hexOf } from "./model-glb.mjs";

export const PERSON = 1.6; // metres

/** One coloured mesh for each part name, in block cells; `hex` is the real colour of each triangle. */
export function meshesOf(parts, palette = {}) {
  const names = new Map();
  for (const p of parts) if (!p.drawn || p.faces) names.set(p.name, [...(names.get(p.name) || []), p]);
  return [...names].map(([name, shapes]) => {
    const cubes = shapes[0].faces;
    const g = cubes ? partGeometry(THREE, shapes[0]) : mergeGeometry(THREE, shapes, palette);
    const array = (key) => g.getAttribute(key).array;
    const hex = cubes
      ? Array.from({ length: array("base").length / 9 }, (_, t) => hexOf(array("base").subarray(t * 9, t * 9 + 3)))
      : shapes.flatMap((s) => Array(partGeometry(THREE, s).getAttribute("position").count / 3).fill(colourHex(s.colour, palette).toLowerCase()));
    return { name, position: array("position"), color: array("color"), hex, normal: array("normal"), cubes: Boolean(cubes) };
  });
}

/** How far these meshes reach along x, y and z, in cells. */
export function cellsAcross(meshes) {
  const span = (i) => meshes.reduce(([low, high], m) => m.position.reduce(([a, b], v, k) => (k % 3 === i ? [Math.min(a, v), Math.max(b, v)] : [a, b]), [low, high]), [Infinity, -Infinity]);
  return [0, 1, 2].map((i) => span(i)[1] - span(i)[0]);
}

/** Every move as a clip for the GLB writer; `more` = further moves, such as MORE_MOVES of moves-borrowed.js. */
export const gameClips = (rig, more = []) => [...ALL_MOVES.map((m) => ({ ...m, loop: LOOPS.includes(m.id), pose: (t) => movePose(rig, m.id, t) })),
  ...more.map((m) => ({ ...m, pose: (t) => m.play(rig, m.id, t) }))];

/**
 * `parts` as built for the recipe `drawn` -> { glb: Uint8Array, triangles, moves, speed }, `tall` in metres.
 * `speed` is how fast the model walks and runs, in metres a second, so its feet do not slide.
 */
export function heroGlb(parts, drawn, { name = drawn.name, tall = PERSON } = {}) {
  const meshes = meshesOf(parts, drawn.palette), rig = rigFor(drawn);
  const clips = gameClips(rig).map((clip) => heldUp(rig, meshes, clip));
  const cell = tall / cellsAcross(meshes)[1];
  const { glb, triangles } = glbOf(name, meshes, rig, { clips, paints: drawn.palette, cell });
  const speed = Object.fromEntries(["walk", "run"].map((id) => {
    const move = ALL_MOVES.find((m) => m.id === id);
    return [id, (travelOf(rig, id, move.frames).reduce((a, b) => a + b, 0) * cell) / move.seconds];
  }));
  return { glb, triangles, moves: clips.map((c) => c.id), speed };
}
