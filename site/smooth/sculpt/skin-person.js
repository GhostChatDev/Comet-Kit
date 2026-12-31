// A whole person as the game model's meshes: the baked head, the body, hands, eyes, and the
// hair and clothes of the hair module. The same list is drawn and saved.
import { makePerson } from "./body-make.js";
import { skinPaint } from "./skin-paint.js";
import { skinQuads, headMesh, bakeSkin } from "./skin-bake.js";
import { eyeMeshes } from "./eye-look.js";
import * as plain from "./body-hair.js";
import { addTangents } from "../tangents.js";
import { faceTable } from "./face-people.js";
import { dressedBody } from "./wear-mesh.js";
import { wearPaint } from "./wear-paint.js";
import { CLOTH } from "./cloth-picture.js";
import { warpOf, warpField, warpMesh, warpEyes, toneAt, tinted } from "./face-warp.js";

/** Skin above the neckline, cloth under it, and the neckline's own thick sewn edge between them. */
function collared(person, skin, cloth) {
  const { centre: c, H } = person.field, { s } = person.measure;
  return (X, Y, Z, chart) => {
    const x = (X - c[0]) / H, y = (Y - c[1]) / H, over = (y + 0.7 - 0.55 * x * x) * H;
    if (y > -0.5 || over > 0.004 * s) {
      const out = skin(X, Y, Z, chart);
      // The shade the edge throws on the neck.
      const dim = y > -0.5 ? 1 : 1 - 0.45 * Math.max(0, 1 - over / (0.02 * s));
      return dim === 1 ? out : { ...out, colour: out.colour.map((v, i) => v * dim ** (i ? 1.15 : 0.9)) };
    }
    const out = cloth(X, Y, Z), k = Math.min(1, Math.max(0, (0.004 * s - over) / (0.0022 * s))), stitch = Math.exp(-(((over + 0.007 * s) / (0.001 * s)) ** 2));
    return { ...out, colour: out.colour.map((v) => v * (1 - 0.3 * (1 - k) - 0.16 * stitch)), bump: out.bump + 0.002 * s * k * k * (3 - 2 * k) - 0.0004 * s * stitch };
  };
}

/** The head with its three pictures, baked on the solved form where there is a table. */
export function headSkin(person, look, { size = 1024, brows = true, scalp = null, table = null, jacket = null } = {}) {
  // Under its neckline the front of the neck is jacket already: the edge is drawn, not left to the net.
  const skinned = (paint) => (jacket ? collared(person, paint, wearPaint(person, { ...look, cloth: jacket })) : paint);
  let mesh = headMesh(person), field = person.field, paint = skinned(skinPaint(field, look, { brows, scalp }));
  if (table) {
    const warp = warpOf(field, table), { centre: c, H } = field, plainPaint = paint, tables = mesh;
    mesh = addTangents(warpMesh(tables, warp));
    field = warpField(field, warp);
    // Paint sticks to the surface: it is read where the point came from.
    paint = (x, y, z, chart) => {
      const q = warp.back([x, y, z]), out = plainPaint(...q, chart);
      return { ...out, colour: tinted(out.colour, toneAt(table, (q[0] - c[0]) / H, (q[1] - c[1]) / H, (q[2] - c[2]) / H)) };
    };
  }
  const maps = bakeSkin(mesh, field, paint, { size });
  delete mesh.chartOf;
  return { ...mesh, map: maps.colour, normalMap: maps.normal, roughMap: maps.orm, kind: "skin", name: "head" };
}

function tintedMap(map, brow) {
  const by = brow.map(Math.exp), rgba = Uint8Array.from(map.rgba);
  for (let i = 0; i < rgba.length; i += 4) rgba.set(tinted([map.rgba[i], map.rgba[i + 1], map.rgba[i + 2]], by).map((v) => Math.min(255, Math.round(v))), i);
  return { ...map, rgba };
}

/** `hairs` is the hair module: dressHair and scalp when it has them, else its plain pieces. */
export function dressPerson(who, { size = 1024, hairs = plain, head = null, person = makePerson(who), table = faceTable(who), wear = null, wearSize = size } = {}) {
  const F = person.field, look = who.look || {}, cloth = look.cloth || [150, 146, 142];
  const made = hairs.dressHair ? hairs.dressHair(F, person.measure, who) : null;
  const scalp = hairs.scalp ? hairs.scalp(F, who) : null;
  const skin = head || headSkin(person, look, { size, scalp, brows: !made?.some((m) => m.kind === "brow"), table, jacket: CLOTH[who.name] || cloth });
  const kinds = skinQuads(person);
  const part = (want, name, colour) => {
    const seen = new Map(), positions = [], normals = [], indices = [], from = [];
    const id = (v) => {
      if (!seen.has(v)) {
        seen.set(v, seen.size);
        from.push(v);
        for (let k = 0; k < 3; k += 1) { positions.push(person.positions[v * 3 + k]); normals.push(person.normals[v * 3 + k]); }
      }
      return seen.get(v);
    };
    person.quads.forEach((q, f) => { if (kinds[f] === want) { const [a, b, c, d] = q.map(id); indices.push(a, b, c, a, c, d); } });
    return { name, kind: name, from: Uint32Array.from(from), positions: Float32Array.from(positions), normals: Float32Array.from(normals), indices: Uint32Array.from(indices), colour, rough: 0.9, shine: 0.012 };
  };
  let eyes = eyeMeshes(F, look);
  if (table) eyes = warpEyes(eyes, F, table);
  const meshes = [skin, ...(wear || dressedBody(person, { ...look, cloth: CLOTH[who.name] || cloth }, { size: wearSize })), part("hand", "hands", look.skin || [210, 171, 138]), ...eyes];
  // What grows on the head follows the solved form.
  const follow = (m) => {
    if (!table || m.kind === "cloth") return m;
    const out = warpMesh(m, warpOf(F, table));
    return m.kind === "brow" && m.map ? { ...out, map: tintedMap(m.map, table.brow) } : out;
  };
  // The sculpted jacket has its own shoulders and neckline; yoke and lap are only for a head alone.
  if (made) return { meshes: [...meshes, ...made.filter((m) => m.name !== "yoke" && m.name !== "lap").map(follow)], person };
  const hair = hairs.hair(F, { style: look.hair || "swept", part: look.part || 1, volume: look.volume || 1 });
  Object.assign(hair, { kind: "hair", colour: look.hairColour || [104, 66, 44], rough: 0.5 });
  const collar = hairs.collar(person.measure, F);
  Object.assign(collar, { kind: "cloth", colour: cloth.map((v) => v * 0.9) });
  meshes.push(follow(hair), collar);
  if (look.beard) meshes.push(follow(Object.assign(hairs.beard(F), { kind: "beard", colour: look.hairColour })));
  return { meshes, person };
}
