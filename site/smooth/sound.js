// The last look at every mesh: there is something in it, it is closed, and every number is one.
import { isClosed } from "./tidy.js";

export function soundOrThrow(meshes) {
  for (const mesh of meshes) {
    const who = `mesh '${mesh.name}'`;
    if (!mesh.indices.length) throw new Error(`${who} comes out empty: make its parts bigger, its cut smaller, or move a shell onto what it lies over.`);
    if (!isClosed(mesh)) throw new Error(`${who} cannot be closed: make its thinnest part thicker, or move apart parts that only just touch.`);
    if (!mesh.positions.every(Number.isFinite) || !mesh.normals.every(Number.isFinite)) throw new Error(`${who} cannot be made: make its smallest part bigger.`);
  }
}
