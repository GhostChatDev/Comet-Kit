// The dressed body as a mesh of its own with a flat layout and three baked pictures.
import { skinQuads, meshFrom, bakeSkin } from "./skin-bake.js";
import { wearPaint, finisher } from "./wear-paint.js";
import { hiddenUnder } from "./shell-skirt.js";
import { placeOn } from "./wear-form.js";
import { shoeOf } from "./shoe-form.js";
import { boots } from "./wear-boots.js";

/** Everything that is not bare skin or boot: the jacket and the trousers. */
export function wearMesh(person, shoes = "boots") {
  const kinds = skinQuads(person), under = hiddenUnder(person.measure), P = person.positions;
  // What a skirt hides is left out: no thigh can come through it.
  const seen = (f) => !under || person.charts[f].startsWith("arm") || person.quads[f].some((v) => P[v * 3 + 1] < under[0] || P[v * 3 + 1] > under[1]);
  // The hand's own mesh goes on into the sleeve: the arm ends where that has begun.
  const covered = (f) => person.charts[f].startsWith("arm") && person.quads[f].every((v) => placeOn(person.field.parts.arm, Math.abs(P[v * 3]), P[v * 3 + 1], P[v * 3 + 2]).t > 1.92);
  // In a riding boot no trouser leg is seen.
  const inBoot = (f) => shoes === "tall" && person.charts[f].startsWith("leg") && person.quads[f].every((v) => placeOn(person.field.parts.leg, Math.abs(P[v * 3]), P[v * 3 + 1], P[v * 3 + 2]).t > 1.27);
  return meshFrom(person, (f) => kinds[f] === null && !person.charts[f].startsWith("foot") && seen(f) && !covered(f) && !inBoot(f), (quads, charts) => charts);
}

export function dressedBody(person, look, { size = 1024, fine = false } = {}) {
  const mesh = wearMesh(person, shoeOf(look)), maps = bakeSkin(mesh, person.field, wearPaint(person, look), { size, cloth: true });
  delete mesh.chartOf;
  const shoes = boots(person, { boots: [118, 88, 62], soles: [86, 78, 66], ...look }, finisher(person.measure.s, look), { size: size / 2, fine });
  return [{ ...mesh, map: maps.colour, normalMap: maps.normal, roughMap: maps.orm, kind: "wear", name: "body", shine: 0.02, metal: !!person.measure.cut?.torso }, ...shoes];
}
