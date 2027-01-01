// The wardrobe of the figures made after a picture, and dressing: a form and one of our bodies in, a dressed figure out.
// Layer by layer: each piece lies over all that is worn below it.
import { cross, mirrored, sub, unit } from "../site/facet/kit.js";
import { bodyOf } from "./bodies.mjs";
import { Under } from "./fit.mjs";
import { armWraps, boots, gloves, legWraps, trousers } from "./pieces-low.mjs";
import { coat } from "./pieces-coat.mjs";
import { backpack, belt, frontCloth } from "./pieces-on.mjs";
import { beard, topknot } from "./pieces-head.mjs";

const MAKERS = { trousers, "leg wraps": legWraps, boots, "arm wraps": armWraps, gloves, coat, "front cloth": frontCloth, belt, backpack, "hair: topknot": topknot, "beard: long": beard };
/** { kind: [cuts] }, for checkForm(). */
export const WARDROBE = { trousers: ["baggy"], "leg wraps": [], boots: ["ankle"], "arm wraps": [], gloves: ["half"], coat: ["wrap"], "front cloth": [], belt: ["sash"], backpack: ["box"], "hair: topknot": [], "beard: long": [] };

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const OWNER = { trousers: "trousers", seat: "trousers", legwraps: "leg wraps", armwraps: "arm wraps", gloves: "gloves", shaft: "boots", shoe: "boots", bodice: "coat", skirt: "coat", sleeve: "coat", cap: "coat", lapel: "coat", collar: "coat", frontcloth: "front cloth", belt: "belt", tail1: "belt", tail2: "belt", pack: "backpack", strap: "backpack" };
/** Every colour name of the figure as [base, dark, light]. */
export function coloursOf(form) {
  const of = (kind) => form.clothes.find((c) => c.kind === kind) || {}, lift = (c, k) => c.map((v, i) => Math.round(v + (Math.max(v, [255, 206, 150][i]) - v) * k)), tone = (base, dark, light) => { const a = rgb(base), d = dark ? rgb(dark) : a.map((v) => Math.round(v * 0.6)); return [a, d, light ? rgb(light) : lift(a, 0.16)]; }, out = {};
  for (const [name, kind] of Object.entries(OWNER)) { const c = of(kind); if (c.colour) out[name] = tone(c.colour, c.dark, c.light); }
  const C = of("coat"), B = of("belt"), P = of("backpack"), skin = tone(form.skin.colour, form.skin.shade), dark = tone(form.face.eyes), hair = tone(form.hair?.colour || "#3a2a22").map((c, i, all) => (i === 2 ? all[0].map((v) => Math.min(255, v + 12)) : c));
  if (C.colour) { out.lining = tone(C.lining || C.dark || C.colour); for (const n of ["lapel", "collar"]) out[n] = tone(C.trim || C.colour, "#4f2417", "#9a5636"); out.cap = tone(C.trim || C.colour, C.dark, C.colour); }
  if (B.buckle) { out.buckle = tone(B.buckle); out.buckleDark = tone(B.buckle).map((c) => c.map((v) => Math.round(v * 0.68))); out.beltLight = tone(B.light || B.colour, B.dark); }
  if (P.strap) { out.strap = tone(P.strap); out.strapDark = tone(P.strap).map((c) => c.map((v) => Math.round(v * 0.62))); out.packDark = tone(P.dark || P.colour); }
  // The coat catches the light on the chest and is deeper below the belt.
  const blend = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  if (out.sleeve) out.sleeve = [blend(out.sleeve[0], out.sleeve[1], 0.1), out.sleeve[1], blend(out.sleeve[0], out.sleeve[2], 0.5)];
  if (out.bodice) out.bodice = [blend(out.bodice[0], out.bodice[2], 0.4), out.bodice[1], out.bodice[2]];
  if (out.seat) out.seat = [out.seat[1], blend(out.seat[1], [10, 8, 8], 0.4), out.seat[0]];
  if (out.skirt) out.skirt = [blend(out.skirt[0], out.skirt[1], 0.2), out.skirt[1], blend(out.skirt[0], out.skirt[2], 0.25)];
  out.ear = [blend(skin[0], skin[1], 0.85), skin[1], blend(skin[0], skin[1], 0.6)];
  Object.assign(out, { skin, skinDeep: [skin[1], skin[1], skin[0]], head: skin, hair, beard: tone(form.beard?.colour || form.hair?.colour || "#3a2a22"), brow: dark, dark, eye: dark });
  out.beard[2] = out.beard[0].map((v, i) => v + [22, 24, 28][i]);
  out.moustache = [out.beard[0].map((v) => v + 9), out.beard[1], out.beard[2].map((v) => v + 10)];
  // The face's own names: eyes as dark as in the picture, the lids in the shade of the skin.
  for (const n of ["socket", "lipUp", "lipLow", "lip", "earIn"]) out[n] = out.skinDeep;
  for (const n of ["iris", "pupil", "lash", "light"]) out[n] = dark;
  out.eyeWhite = [skin[0].map((v, k) => Math.round(v * 0.55 + skin[1][k] * 0.45)), skin[1], skin[0]];
  return out;
}

/** His own measures (form.figure) count on his own body only; another body wears the same clothes as it is.
 *  { body, layers, pieces, colours, under }. `layers` keep their nets, so a test can look for what comes through. */
export function dress(form, build = form.build) {
  const body = bodyOf(build, { head: form.head, face: form.face, figure: build === form.build ? form.figure : {} }), under = new Under().add("trunk", body.trunk).add("arms", [body.arms[0], ...body.arms.slice(2).filter((_, i) => i % 2 === 0)]).add("legs", body.legs.slice(0, 1)).add("feet", body.legs.slice(2).filter((_, i) => i % 2 === 0)).add("head", body.head.filter((p) => !p.faces.some((f) => f.c === "earIn"))), layers = [];
  const wear = (kind, c) => {
    const make = MAKERS[kind];
    if (!make) return; // checkForm() has said so
    for (const l of make(c, body, under)) {
      for (const [id, chart] of Object.entries(l.piece.charts || {})) if (id.endsWith("/out") && c.pattern === "checks") chart.checks = true;
      layers.push({ ...l, kind, order: layers.length });
      // A maker of several pieces lays them down by itself; the others are laid here.
      if (!["coat"].includes(kind)) { const to = l.region === "legs" ? ["legs"] : [l.region]; for (const r of to) under.add(r, l.both && l.region !== "arms" && l.region !== "legs" ? [l.piece, mirrored(l.piece)] : [l.piece]); }
    }
    if (kind === "trousers") under.add("legs", layers.filter((l) => l.kind === kind).map((l) => mirrored(l.piece)));
  };
  for (const c of form.clothes) wear(c.kind, c);
  if (form.hair) wear(`hair: ${form.hair.kind}`, form.hair);
  if (form.beard) wear(`beard: ${form.beard.kind}`, form.beard);
  const shod = layers.some((l) => l.bare === "foot"), gloved = layers.some((l) => l.palms), isFoot = (p) => p.bones.every((own) => own.some(([n]) => /^foot/.test(n))), isPalm = (p) => p.bones.every((own) => own.every(([n]) => /^(hand|forearm)_/.test(n))) && p.points.length < 20;
  const clothes = layers.flatMap((l) => (l.both ? [l.piece, mirrored(l.piece)] : [l.piece])), bare = uncovered([...body.trunk, ...body.arms.map((p) => (gloved && isPalm(p) ? { ...p, faces: p.faces.map((f) => ({ ...f, c: "gloves" })) } : p)), ...body.legs.filter((p) => !(shod && isFoot(p)))], clothes);
  const ears = body.head.map((p) => (p.faces.some((f) => f.c === "earIn") ? { ...p, faces: p.faces.map((f) => (f.c === "skin" ? { ...f, c: "ear" } : f)) } : p));
  return { name: form.name, body, layers, under, colours: coloursOf(form), pieces: [...bare, ...ears, ...clothes] };
}

/** The bare body without the planes that lie wholly under clothes: nobody sees them, and in a move they could come through. */
function uncovered(pieces, clothes) {
  const over = new Under().add("all", clothes.filter((p) => !/^(beard|moustache|pack|strap)$/.test(p.name || "")));
  return pieces.map((p) => {
    const mid = [0, 1, 2].map((k) => p.points.reduce((s, q) => s + q[k], 0) / p.points.length), out = p.points.map(() => [0, 0, 0]);
    for (const { v } of p.faces) { let n = cross(sub(p.points[v[1]], p.points[v[0]]), sub(p.points[v[2]], p.points[v[0]])); const a = sub(p.points[v[0]], [mid[0], p.points[v[0]][1], mid[2]]); if (n[0] * a[0] + n[2] * a[2] < 0) n = n.map((x) => -x); for (const i of v) n.forEach((x, k) => { out[i][k] += x; }); }
    // On the trunk the cloth lies close; what hangs farther off (a lapel, a cap) leaves the skin to be seen.
    const near = p.bones.some((own) => own.some(([n]) => /^(chest|spine|neck)$/.test(n))) ? 0.045 : 0.14, hid = p.points.map((q, i) => over.far(q, unit(out[i]), ["all"], near) > 0);
    return { ...p, faces: p.faces.filter(({ v }) => !v.every((i) => hid[i])) };
  }).filter((p) => p.faces.length);
}
