// Hair, brows, lashes, beard and collar of a person: meshes with uv, tangents and pictures.
// The work is in hair-*.js and cloth-*.js; this is the door to it.
import { frame } from "./hair-flow.js";
import { builder, tube } from "./hair-cards.js";
import { strands } from "./hair-picture.js";
import { hairOf } from "./hair-people.js";
import { tail, bun } from "./hair-long.js";
import { bob, swept } from "./hair-bob.js";
import { crop, cropCover } from "./hair-short.js";
import { beard, beardSolved, jawCover } from "./hair-beard.js";
import { cap, comb, locks as locksOf, tail as tailOf, bun as bunOf } from "./hair-solved.js";
import { solvedFor, shell, reachTable } from "./hair-shell.js";
import { sculptHair, sculptBeard, sculptCrop, cropRoots, drawnFor, ground, rootCover } from "./hair-sculpt.js";
import { sculptCurls, HEM } from "./hair-curls.js";
import { brows, browShade, lashes } from "./hair-brows.js";
import { collar, placket } from "./cloth-collar.js";
import { slope } from "./body-field.js";
import { CLOTH, yokeCloth, collarCloth, lapCloth } from "./cloth-picture.js";

export { hair, beard, collar } from "./hair-plain.js";

const LONG = { tail, bun, bob, swept };

/** The solved surfaces of a person we know, hung on this head; null for anyone else. */
function solvedHead(F, who) {
  const table = solvedFor(who.name);
  if (!table) return null;
  const reach = reachTable(F);
  return { table, hair: shell(reach, table), beard: table.beard ? shell(reach, table.beard) : null };
}

/**
 * cover 0..1 and colour of what grows in the skin at a world point: fades, hairlines, stubble.
 * A function of field and person, so it follows the head.
 */
export function scalp(field, person) {
  const who = hairOf(person), { centre: c, H } = field;
  const cropped = who.style === "crop" || who.style === "coils", own = cropped && drawnFor(who);
  const short = own?.fade ? cropRoots(own) : cropped ? cropCover(who.style, solvedHead(frame(field), who)?.hair) : null;
  const drawn = short ? null : who.style === "curls" ? { ...drawnFor({ style: "coils" }), root: HEM } : drawnFor(who), under = drawn ? rootCover(ground(frame(field), drawn), drawn) : null;
  const jaw = who.beard || who.stubble ? jawCover(field.marks) : null;
  const brow = browShade(field.marks);
  return (x, y, z) => {
    const h = [(x - c[0]) / H, (y - c[1]) / H, (z - c[2]) / H];
    const top = short && h[1] > -0.3 && field.head(x, y, z) < 0.02 * H ? short(h) * 0.92 : under && h[1] > -0.45 && field.head(x, y, z) < 0.02 * H ? under(h) * 0.9 : 0;
    const chin = jaw ? jaw(h) * (who.beard ? 0.85 : who.stubble * 0.55) : 0;
    const over = brow(h) * 0.5;
    if (over > top && over > chin) return { cover: over, colour: who.brows };
    return { cover: Math.max(top, chin), colour: top >= chin ? (cropped ? who.colours[0].map((v, k) => v * 0.7 + who.colours[1][k] * 0.3) : who.colours[0]) : who.colours[1].map((v) => v * 0.9) };
  };
}

/** detail 1 is the close-up (about 45,000 triangles), 0.4 the game model (about 9,000). */
export function dressHair(field, measure, person, { detail = 1 } = {}) {
  const who = hairOf(person), F = frame(field), meshes = [], fine = detail > 0.6, size = fine ? 1024 : 512;
  const make = (kind, pic, extra = {}) => {
    const b = builder(F, { kind, colour: who.colours[1], round: kind === "hair" ? 0.82 : 0, ...pic, ...extra });
    meshes.push(b);
    return b;
  };
  const solid = strands(who.colours, { size, wide: size / 2, times: 5 }), cards = strands(who.colours, { size, locks: 4, seed: 19, contrast: 0.26 });
  const found = solvedHead(F, who);
  if (who.style === "curls") meshes.push(sculptCurls(F, who, { detail }));
  else if (LONG[who.style] && drawnFor(who)) {
    const { mesh, drawn } = sculptHair(F, who, { detail });
    meshes.push(mesh);
    if (drawn.tail?.tie) {
      const [[x, y, z], [a, b]] = drawn.tail.tie, tie = make("hair", strands(who.colours.map((col) => col.map((v) => v * 0.35)), { size: 64 }), { tie: true });
      tube(F, tie, (t) => [x + Math.cos(t * Math.PI * 2) * a, y + Math.sin(t * Math.PI * 2) * b, z - 0.03 * Math.sin(t * Math.PI * 2)], 0.014, { segs: fine ? 20 : 8, round: 6 });
    }
  } else if (found && LONG[who.style]) {
    const out = { cap: make("hair", solid), locks: make("hair", cards) };
    cap(F, out.cap, found.hair, fine ? {} : { daz: 12, del: 9 });
    comb(F, out, found.hair, who.style, { detail });
    if (found.table.locks) locksOf(F, out, found.hair, found.table.locks, { detail });
    if (found.table.tail) {
      tailOf(F, out, found.table.tail, { detail });
      const knot = found.table.tail.c[0], tie = make("hair", strands(who.colours.map((col) => col.map((v) => v * 0.35)), { size: 64 }), { tie: true });
      tube(F, tie, (t) => [knot[0] + Math.cos(t * Math.PI * 2) * 0.07, knot[1] + Math.sin(t * Math.PI * 2) * 0.07, knot[2] + 0.02], 0.02, { segs: 24, round: 6 });
    }
    if (found.table.bun) bunOf(F, out, found.table.bun, { detail });
  } else if (LONG[who.style]) {
    const out = { cap: make("hair", solid), locks: make("hair", cards), tie: null };
    if (who.style === "tail") out.tie = make("hair", strands(who.colours.map((col) => col.map((v) => v * 0.35)), { size: 64 }), { tie: true });
    LONG[who.style](F, out, { part: who.part, detail });
  } else if (drawnFor(who)?.fade) meshes.push(...sculptCrop(F, who, { detail }));
  else {
    const shells = crop(F, { layer: () => builder(F, { kind: "hair", colour: who.colours[1] }) }, { style: who.style, colours: who.colours, detail, solved: found?.hair });
    meshes.push(...shells);
  }
  if (who.beard && drawnFor({ style: "swept" })?.beard) {
    meshes.push(sculptBeard(F, { ...who, name: drawnFor(who)?.beard ? who.name : "Ozren" }, { detail }));
  } else if (who.beard) {
    const white = strands(who.colours, { size: 512, seed: 29, sheen: 0.06, contrast: 0.4, times: 4 });
    const fuzz = strands(who.colours, { size: 512, locks: 4, times: 2, seed: 37, sheen: 0.06, contrast: 0.3 });
    const lie = { round: 0, normalAt: (p) => slope(field.head, p[0], p[1], p[2], 0.004) };
    const parts = { body: make("beard", white, lie), fuzz: make("beard", fuzz, lie), tufts: make("beard", fuzz, lie) };
    if (found?.beard) beardSolved(F, parts, found.beard, { detail });
    else beard(F, parts, { detail });
  }
  const brow = make("brow", {}, { colour: who.brows, alphaTest: 0.5 });
  const browPicture = brows(F, { brow }, { colour: who.brows, detail });
  if (who.lashes) lashes(F, { lash: make("lash", {}, { colour: [34, 22, 20] }) }, { detail });
  const colour = CLOTH[who.name] || person.look?.cloth || [120, 116, 108], worn = who.name === "Bram" ? 0.17 : 0.075;
  const yoke = builder(F, { kind: "cloth", colour }), turn = builder(F, { kind: "cloth", colour }), lap = builder(F, { kind: "cloth", colour });
  const { lines, tip, stitch } = collar(field, measure, { yoke, turn }, { detail });
  placket(field, measure, { lap }, { detail });
  const done = meshes.map((b) => (b.done ? b.done() : b));
  for (const mesh of done) if (mesh.kind === "brow") Object.assign(mesh, browPicture);
  done.push(
    { ...yoke.done(), name: "yoke", ...yokeCloth(colour, lines, { size, worn, tip }), alphaTest: 0.5 },
    { ...turn.done(), name: "collar", ...collarCloth(colour, { size, worn, stitch }), alphaTest: 0.5 },
    { ...lap.done(), name: "lap", ...lapCloth(colour, { size: size / 2, worn }), alphaTest: 0.5 },
  );
  // The beard is its own soft shade: casting on itself only turns it grey.
  for (const mesh of done) if (mesh.kind === "beard") mesh.noCast = true;
  return done.filter((mesh) => mesh.indices.length);
}
