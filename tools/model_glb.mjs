// The GLB writer for Node tools: the same model the pages make, handed back as a Buffer.
import { glbOf as glbBytes } from "../site/model-glb.mjs";

export { CELL, hexOf } from "../site/model-glb.mjs";

/** As `glbOf` in site/model-glb.mjs. */
export function glbOf(...args) {
  const { glb, triangles } = glbBytes(...args);
  return { glb: Buffer.from(glb.buffer, glb.byteOffset, glb.byteLength), triangles };
}
