// A whole person as the game model's meshes: the baked head, the body, hands, eyes, and the
// hair and clothes of the hair module. The same list is drawn and saved.
import { makePerson } from "./body-make.js";
import { skinPaint } from "./skin-paint.js";
import { skinQuads, headMesh, bakeSkin } from "./skin-bake.js";
import { eyeMeshes } from "./eye-look.js";
import * as plain from "./body-hair.js";

/** The head with its three pictures. */
export function headSkin(person, look, { size = 1024, brows = true, scalp = null } = {}) {
  const mesh = headMesh(person);
  const maps = bakeSkin(mesh, person.field, skinPaint(person.field, look, { brows, scalp }), { size });
  delete mesh.chartOf;
  return { ...mesh, map: maps.colour, normalMap: maps.normal, roughMap: maps.orm, kind: "skin", name: "head" };
}

/** `hairs` is the hair module: dressHair and scalp when it has them, else its plain pieces. */
export function dressPerson(who, { size = 1024, hairs = plain, head = null, person = makePerson(who) } = {}) {
  const F = person.field, look = who.look || {}, cloth = look.cloth || [150, 146, 142];
  const made = hairs.dressHair ? hairs.dressHair(F, person.measure, who) : null;
  const scalp = hairs.scalp ? hairs.scalp(F, who) : null;
  const skin = head || headSkin(person, look, { size, scalp, brows: !made?.some((m) => m.kind === "brow") });
  const kinds = skinQuads(person);
  const part = (want, name, colour) => {
    const seen = new Map(), positions = [], normals = [], indices = [];
    const id = (v) => {
      if (!seen.has(v)) {
        seen.set(v, seen.size);
        for (let k = 0; k < 3; k += 1) { positions.push(person.positions[v * 3 + k]); normals.push(person.normals[v * 3 + k]); }
      }
      return seen.get(v);
    };
    person.quads.forEach((q, f) => { if (kinds[f] === want) { const [a, b, c, d] = q.map(id); indices.push(a, b, c, a, c, d); } });
    return { name, kind: name, positions: Float32Array.from(positions), normals: Float32Array.from(normals), indices: Uint32Array.from(indices), colour, rough: 0.9, shine: 0.012 };
  };
  const meshes = [skin, part(null, "body", cloth), part("hand", "hands", look.skin || [210, 171, 138]), ...eyeMeshes(F, look)];
  if (made) return { meshes: [...meshes, ...made], person };
  const hair = hairs.hair(F, { style: look.hair || "swept", part: look.part || 1, volume: look.volume || 1 });
  Object.assign(hair, { kind: "hair", colour: look.hairColour || [104, 66, 44], rough: 0.5 });
  const collar = hairs.collar(person.measure, F);
  Object.assign(collar, { kind: "cloth", colour: cloth.map((v) => v * 0.9) });
  meshes.push(hair, collar);
  if (look.beard) meshes.push(Object.assign(hairs.beard(F), { kind: "beard", colour: look.hairColour }));
  return { meshes, person };
}
