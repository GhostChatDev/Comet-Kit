// The figure as one GLB, in a browser: net, painted picture with its soft shade, bones and moves.
import { shade } from "../site/facet/brush.js";
import { personGlb } from "../site/smooth/sculpt/skin-glb.js";
import { layOut } from "./atlas.mjs";
import { bake } from "./bake.mjs";
import { paintAll } from "./paint.js";
import { meshOf, rig } from "./rig.mjs";
import { dress } from "./wardrobe.mjs";

/** fileOf(form) -> { glb, triangles, bones, chains, moves }. size: dots of the picture's side. */
export async function fileOf(form, { build, size = 1536 } = {}) {
  const figure = rig(dress(form, build), { armsOut: form.pose?.arms }), layout = layOut({ ...figure, pose: null }, { size }), canvas = paintAll(layout, figure.colours, { name: form.name, form });
  const { triangles } = layout, seen = canvas.getContext("2d").getImageData(0, 0, size, size).data, rgb = new Uint8Array(size * size * 3);
  for (let i = 0; i < size * size; i += 1) for (let k = 0; k < 3; k += 1) rgb[i * 3 + k] = seen[i * 4 + k];
  const [open] = shade([{ positions: triangles.flatMap((t) => t.p.flat()), normals: triangles.flatMap((t) => [...t.n, ...t.n, ...t.n]) }]);
  // Eyes and brows keep their tone; all else is darker where planes lie close, as on his pictures.
  const mesh = meshOf(bake(layout, rgb, triangles.flatMap((t, i) => [0, 1, 2].map((k) => (t.still ? 1 : 0.45 + 0.55 * open[i * 3 + k] ** 0.8)))));
  const glb = await personGlb([{ ...mesh, map: { w: size, h: size, rgb }, rough: 0.95, label: form.name }], form.name, { bones: figure.bones, weights: (m) => m.weights, moves: figure.moves });
  return { glb, triangles: triangles.length, bones: figure.bones.length, chains: figure.chains.length, moves: figure.moves.map((m) => ({ name: m.name, seconds: m.seconds, speed: m.speed })) };
}
