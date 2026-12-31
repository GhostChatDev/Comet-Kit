// A whole person as the game model's meshes: the baked head, the body, hands, eyes, and the
// hair and clothes of the hair module. The same list is drawn and saved.
import { makePerson } from "./body-make.js";
import { skinPaint } from "./skin-paint.js";
import { headMesh, bakeSkin } from "./skin-bake.js";
import { eyeMeshes } from "./eye-look.js";
import * as plain from "./body-hair.js";
import { addTangents } from "../tangents.js";
import { faceTable } from "./face-people.js";
import { dressedBody } from "./wear-mesh.js";
import { wearPaint } from "./wear-paint.js";
import { piecesOf } from "./shell-all.js";
import { insideHat } from "./shell-hats.js";
import { handMesh } from "./skin-hand.js";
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
export function headSkin(person, look, { size = 1024, formSize = 768, brows = true, scalp = null, table = null, jacket = null } = {}) {
  // Under its neckline the front of the neck is jacket already: the edge is drawn, not left to the net.
  const skinned = (paint) => (jacket ? collared(person, paint, wearPaint(person, { ...look, cloth: jacket })) : paint);
  let mesh = headMesh(person), field = person.field, paint = skinned(skinPaint(field, look, { brows, scalp }));
  if (table) {
    const warp = warpOf(field, table), { centre: c, H } = field, plainPaint = paint, tables = mesh;
    mesh = addTangents(warpMesh(tables, warp));
    field = warpField(field, warp);
    // Paint sticks to the surface: it is read where the point came from.
    paint = (x, y, z, chart, relief) => {
      const q = warp.back([x, y, z]), out = plainPaint(...q, chart);
      if (relief) return out;
      return { ...out, colour: tinted(out.colour, toneAt(table, (q[0] - c[0]) / H, (q[1] - c[1]) / H, (q[2] - c[2]) / H)) };
    };
  }
  const maps = bakeSkin(mesh, field, paint, { size, formSize });
  delete mesh.chartOf;
  return { ...mesh, map: maps.colour, normalMap: maps.normal, roughMap: maps.orm, kind: "skin", name: "head" };
}

function tintedMap(map, brow) {
  const by = brow.map(Math.exp), rgba = Uint8Array.from(map.rgba);
  for (let i = 0; i < rgba.length; i += 4) rgba.set(tinted([map.rgba[i], map.rgba[i + 1], map.rgba[i + 2]], by).map((v) => Math.min(255, Math.round(v))), i);
  return { ...map, rgba };
}

/** `hairs` is the hair module: dressHair and scalp when it has them, else its plain pieces. `only` makes one part of the
 *  person ("head", "wear" or "rest"), so that three can be made side by side; `detail` is the hair's. */
export function dressPerson(who, { size = 1024, hairs = plain, head = null, person = makePerson(who), table = faceTable(who), wear = null, wearSize = size, formSize = 768, only = null, detail = 1 } = {}) {
  const part = (name) => !only || only === name;
  const F = person.field, look = who.look || {}, cloth = look.cloth || [150, 146, 142];
  const made = hairs.dressHair && (part("rest") || part("head")) ? hairs.dressHair(F, person.measure, who, { detail }) : null;
  const scalp = hairs.scalp ? hairs.scalp(F, who) : null;
  const skin = head || part("head") && headSkin(person, look, { size, formSize, scalp, brows: !made?.some((m) => m.kind === "brow"), table, jacket: CLOTH[who.name] || cloth });
  let eyes = eyeMeshes(F, look);
  if (table) eyes = warpEyes(eyes, F, table);
  const meshes = [skin, ...(wear || (part("wear") ? dressedBody(person, { ...look, cloth: CLOTH[who.name] || cloth }, { size: wearSize, fine: detail > 0.6 }) : [])), ...(part("wear") ? piecesOf(person, look, { size: wearSize, fine: detail > 0.6, light: person.indices.length < 24000 }) : []), part("rest") && handMesh(person, look.skin || [210, 171, 138], { size: size && Math.max(256, size / 2), light: person.indices.length < 24000 }), ...(part("rest") ? eyes : [])].filter(Boolean);
  if (!part("rest")) return { meshes, person };
  // What grows on the head follows the solved form.
  const follow = (m) => {
    if (!table || m.kind === "cloth") return m;
    const out = warpMesh(m, warpOf(F, table));
    return m.kind === "brow" && m.map ? { ...out, map: tintedMap(m.map, table.brow) } : out;
  };
  // Hair above a hat's band lies inside it; what has no collar shows none.
  const { hat, collar: turned } = person.measure.cut || {}, inside = hat && hat !== "none" ? insideHat(F, hat) : null;
  const show = (g) => { if (!inside || g.kind !== "hair") return g; const P = g.positions, T = g.indices, keep = []; for (let t = 0; t < T.length; t += 3) if (![0, 1, 2].every((k) => inside(P[T[t + k] * 3], P[T[t + k] * 3 + 1], P[T[t + k] * 3 + 2]))) keep.push(T[t], T[t + 1], T[t + 2]); return { ...g, indices: Uint32Array.from(keep) }; };
  // The sculpted jacket has its own shoulders and neckline; yoke and lap are only for a head alone.
  if (made) return { meshes: [...meshes, ...made.filter((g) => g.name !== "yoke" && g.name !== "lap" && (g.name !== "collar" || (turned !== false && person.measure.cut?.back !== "cape" && person.measure.cut?.back !== "shortcape"))).map(follow).map(show)], person };
  const hair = hairs.hair(F, { style: look.hair || "swept", part: look.part || 1, volume: look.volume || 1 });
  Object.assign(hair, { kind: "hair", colour: look.hairColour || [104, 66, 44], rough: 0.5 });
  const collar = hairs.collar(person.measure, F);
  Object.assign(collar, { kind: "cloth", colour: cloth.map((v) => v * 0.9) });
  meshes.push(follow(hair), collar);
  if (look.beard) meshes.push(follow(Object.assign(hairs.beard(F), { kind: "beard", colour: look.hairColour })));
  return { meshes, person };
}
