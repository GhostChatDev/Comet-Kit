// A recipe (library.mjs) to a model: the facets, the skeleton, and the model in any moment of a move.
import { Mesh, SHADES } from "./shapes.mjs";
import { placesOf, rigOf } from "./rig.mjs";
import { head, torso, arms, legs } from "./body.mjs";
import { face, ears, hair, mask } from "./face.mjs";
import * as hats from "./hats.mjs";
import * as wear from "./clothes.mjs";
import * as gear from "./gear.mjs";
import { gearDetail } from "./details.mjs";
import * as north from "./viking.mjs";
import { ROUND } from "./moves.mjs";
import { ONCE, BLOCK } from "./acts.mjs";
import { swung } from "./swing.mjs";
import { heldUp } from "../held-up.mjs";
import { transformsOf } from "../rig.js";

export const PERSON = 1.62; // metres to the crown

export function build(r) {
  const m = placesOf(r), mesh = new Mesh(r.tones ?? 3), f = r.face || {};
  const skin = f.shadow ? (typeof f.shadow === "string" ? f.shadow : "#10161d") : r.skin || "#e3a877";
  const from = mesh.tris.length;
  head(mesh, m, skin);
  if (!f.shadow) ears(mesh, m, skin, f.ears === "pointed");
  const bare = mesh.tris.length;
  torso(mesh, m, r.shirt, skin);
  arms(mesh, m, { skin, ...r.sleeves });
  legs(mesh, m, r.legs.colour, r.legs);
  boots(mesh, m, r);
  const dressed = mesh.tris.length;
  face(mesh, m, f, skin);
  if (f.mask) mask(mesh, m, f.mask);
  hair(mesh, m, r.hair && { ...r.hair, under: Boolean(r.hat) });
  if (r.hair?.style === "swept") north.swept(mesh, m, r.hair);
  if (r.beard) north.beard(mesh, m, r.beard);
  if (r.hat) hats[r.hat.type](mesh, m, r.hat);
  grow(mesh.tris.slice(from, bare).concat(mesh.tris.slice(dressed)), m.chin, HEAD);
  if (r.coat) { const list = wear.coat(mesh, m, r.coat); if (r.coat.edge) wear.edges(mesh, m, list, r.coat.edge); }
  for (const p of r.panels || []) wear.panel(mesh, m, p);
  if (r.tassets) gear.tassets(mesh, m, r.tassets);
  if (r.collar) wear.collar(mesh, m, r.collar);
  for (const s of r.straps || []) gear.strap(mesh, m, s);
  if (r.belt) gear.belt(mesh, m, r.belt);
  if (r.satchel) gear.satchel(mesh, m, r.satchel);
  if (r.wraps) wear.wraps(mesh, m, { ...r.wraps, arms: r.wraps.arms && !r.sleeves.cuff }); // a gauntlet covers them
  if (r.scarf) wear.scarf(mesh, m, r.scarf);
  if (r.mantle) wear.mantle(mesh, m, r.mantle);
  if (r.pauldrons) gear.pauldrons(mesh, m, r.pauldrons);
  if (r.cape) wear.cape(mesh, m, r.cape);
  if (r.fur) north.fur(mesh, m, r.fur);
  north.studs(mesh, m, r);
  for (const g of r.gear || []) (g.type === "shield" ? north.shield : gear[g.type])(mesh, m, g);
  gearDetail(mesh, m, r);
  const carries = [["l", "held_l"], ["r", "held_r"]].filter(([, part]) => mesh.tris.some((t) => t.part === part)).map(([s]) => s);
  // What the hand does when this person strikes: a sword cuts, a staff or orbs cast, else the fists.
  const held = (r.gear || []).find((g) => g.type === "staff") || (r.gear || []).find((g) => g.type === "sword" && g.at === "hand");
  const orbs = (r.gear || []).some((g) => g.type === "orbs");
  const weapon = held ? { s: (held.side ?? (held.type === "staff" ? 1 : -1)) < 0 ? "l" : "r", type: held.type } : orbs ? { s: "r", type: "orbs" } : null;
  const worn = (r.gear || []).find((g) => g.type === "shield");
  const shield = worn ? ((worn.side ?? -1) < 0 ? "l" : "r") : null;
  const used = new Set(mesh.tris.flatMap((t) => t.weights.flatMap((w) => w.map(([name]) => name))));
  return { name: r.name, mesh, rig: rigOf(m, carries, { used, weapon, shield }), places: m };
}

const HEAD = 1.13; // the drawn people have large heads
/** Makes the head and all on it bigger, from the chin. */
const grow = (tris, chin, k) => { for (const t of tris) t.p = t.p.map(([x, y, z]) => [x * k, chin + (y - chin) * k, z * k]); };

function boots(mesh, m, r) { wear.boots(mesh, m, r.boots); }

const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const rgbOf = (t) => [1, 3, 5].map((i) => Math.min(1, (parseInt(t.colour.slice(i, i + 2), 16) / 255) * SHADES[t.shade]));

/** The moves of this model as clips ({ id, label, seconds, frames, loop, pose }), a held thing kept above the floor. */
export function clipsOf(model) {
  const held = ["held_l", "held_r"].map((part) => ({ name: part, position: model.mesh.tris.filter((t) => t.part === part).flatMap((t) => t.p.flat()) })).filter((m) => m.position.length);
  return [...ROUND, ...ONCE, ...(model.rig.shield ? [BLOCK] : [])].map((m) => swung(model.rig, m)).map((clip) => heldUp(model.rig, held, clip));
}

/**
 * The model in a pose (null = as made) as [{ position, color }, the same for what glows, and for steel] in linear light,
 * for a picture. A pose is what clipsOf(model)[n].pose(t) gives.
 */
export function posed(model, pose = null) {
  const all = pose ? transformsOf(model.rig, pose) : null;
  return ["paint", "glow", "metal"].map((kind) => {
    const tris = model.mesh.tris.filter((t) => (t.glow ? "glow" : t.metal ? "metal" : "paint") === kind);
    const position = new Float32Array(tris.length * 9), color = new Float32Array(position.length);
    tris.forEach((tri, i) => {
      const paint = rgbOf(tri).map(linear);
      tri.p.forEach((p, v) => {
        let out = p;
        if (all) {
          out = [0, 0, 0];
          for (const [joint, share] of tri.weights[v]) { const { m, t } = all[joint]; for (let k = 0; k < 3; k += 1) out[k] += (m[k][0] * p[0] + m[k][1] * p[1] + m[k][2] * p[2] + t[k]) * share; }
        }
        position.set(out, i * 9 + v * 3);
        color.set(paint, i * 9 + v * 3);
      });
    });
    return { position, color, glow: kind === "glow", metal: kind === "metal" };
  }).filter((mesh) => mesh.position.length);
}
