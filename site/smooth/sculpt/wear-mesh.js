// The dressed body as a mesh of its own with a flat layout and three baked pictures.
import { skinQuads, meshFrom, bakeSkin } from "./skin-bake.js";
import { wearPaint, finisher } from "./wear-paint.js";
import { boots } from "./wear-boots.js";

/** Everything that is not bare skin or boot: the jacket and the trousers. */
export function wearMesh(person) {
  const kinds = skinQuads(person);
  return meshFrom(person, (f) => kinds[f] === null && !person.charts[f].startsWith("foot"), (quads, charts) => charts);
}

export function dressedBody(person, look, { size = 1024 } = {}) {
  const mesh = wearMesh(person), maps = bakeSkin(mesh, person.field, wearPaint(person, look), { size, cloth: true });
  delete mesh.chartOf;
  const shoes = boots(person, { boots: [118, 88, 62], soles: [86, 78, 66], ...look }, finisher(person.measure.s, look), { size: size / 2 });
  return [{ ...mesh, map: maps.colour, normalMap: maps.normal, roughMap: maps.orm, kind: "wear", name: "body", shine: 0.02 }, ...shoes];
}
