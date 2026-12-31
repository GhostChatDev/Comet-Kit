// The four steps, each from the build alone: block-out, sculpt, net, texture; then the file.
// What a step makes is kept until a choice it reads changes, so a colour never rebuilds the net.
import { measure } from "./body-measure.js";
import { makeBodyField } from "./body-field.js";
import { blockOut } from "./body-block.js";
import { makePerson } from "./body-make.js";
import { dressPerson } from "./skin-person.js";
import { personGlb } from "./skin-glb.js";
import { bonesOf, weightsOf } from "./person-bones.js";
import { movesOf } from "./person-moves.js";
import { flatten } from "./person-flat.js";
import { NETS, personOf } from "./step-build.js";
import * as hairs from "./body-hair.js";

const kept = new Map();
/** The last three of a kind are kept, by what they were made from. */
function keep(kind, from, make) {
  const key = `${kind}:${JSON.stringify(from)}`;
  if (!kept.has(key)) {
    const same = [...kept.keys()].filter((k) => k.startsWith(`${kind}:`));
    if (same.length > 2) kept.delete(same[0]);
    kept.set(key, make());
  }
  return kept.get(key);
}
const worn = ({ look: l }) => [l.top, l.bottom, l.hat, l.back, l.shoes];
const personNet = (who, net) => keep("person", [who.body, who.face, worn(who), NETS[net].triangles], () => makePerson(who, { triangles: NETS[net].triangles }));
const triangles = (meshes) => Math.round(meshes.reduce((s, m) => s + m.indices.length / 3, 0));

/** Step 1: the big forms as plain solids. At once, so a slider can be dragged. */
export function makeBlock(build) {
  const { who, understood, unknown, shown } = personOf(build), m = measure(who.body), solid = blockOut(m, makeBodyField(m, who.face));
  return { meshes: [{ ...solid, kind: "block" }], report: { height: m.height, heads: m.body.heads, understood, unknown, shown } };
}

const CLAY = { hair: [150, 142, 132], beard: [150, 142, 132], eye: [205, 200, 192], brow: [120, 112, 104], lash: [90, 84, 78] };
/** Step 2: the true form of head, hair, clothes and hands, in clay. It is the model itself, not yet painted. */
export function makeSculpt(build, net = "game") {
  const { who, shown } = personOf(build), { body, face, look } = who, person = personNet(who, net);
  const meshes = keep("shape", [body, face, look.hair, look.beard, worn(who), net], () => dressPerson(who, { size: 0, hairs, person, detail: NETS[net].hair }).meshes
    .map(({ name, kind, positions, normals, indices, uv, map, alphaTest, tangents }) => ({ name, kind, positions, normals, indices, colour: CLAY[kind] || [178, 168, 156], ...(alphaTest && map ? { uv, map, alphaTest, tangents } : {}) })));
  return { meshes, report: { triangles: triangles(meshes), shown } };
}

/** Step 3: the same with its net drawn: the four sided faces of body, head and hands, and what they cost. */
export function makeNet(build) {
  const { meshes } = makeSculpt(build, build.net), person = personNet(personOf(build).who, build.net), four = person.quads.length;
  const lines = keep("lines", [build.block, build.sculpt, build.words, build.net], () => meshes.filter((m) => ["skin", "wear", "hands"].includes(m.kind)).map((m) => {
    const seen = new Set(), out = [], T = m.indices, fours = !/^boot/.test(m.name);
    const edge = (a, b) => { const key = a < b ? a * 1e6 + b : b * 1e6 + a; if (!seen.has(key)) { seen.add(key); out.push(a, b); } };
    for (let t = 0; t < T.length; t += 6) {
      const two = [[T[t], T[t + 1], T[t + 2]], [T[t + 3], T[t + 4], T[t + 5]]], both = two[0].filter((v) => two[1].includes(v));
      for (const [a, b, c] of two) for (const [p, q] of [[a, b], [b, c], [c, a]]) if (q !== undefined && !(fours && both.includes(p) && both.includes(q))) edge(p, q);
    }
    return { of: m.name, positions: m.positions, normals: m.normals, indices: Uint32Array.from(out) };
  }));
  const all = triangles(meshes), body = person.indices.length / 3;
  return { meshes, lines, report: { triangles: all, body, fourSided: (four * 2) / body, bones: bonesOf(person).length, pictures: NETS[build.net].size } };
}

/** Step 4, one part ("head", "wear" or "rest") at a time: three can be made side by side. */
export function makeTexture(build, part, size) {
  const { who } = personOf(build), person = personNet(who, build.net), big = size > 300;
  const reads = { head: [who.look, size], wear: [...["cloth", "trousers", "boots", "leather", "worn", "dirt", "skin", "skirt", "hatColour", "cape", "metal"].map((k) => who.look[k]), size], rest: [who.look, size] }[part];
  return { meshes: keep(`texture-${part}`, [who.body, who.face, worn(who), build.net, ...reads], () => dressPerson(who, { size, wearSize: size, formSize: big ? 768 : 256, hairs, person, only: part, detail: NETS[build.net].hair }).meshes) };
}

const rigOf = (build) => { const person = personNet(personOf(build).who, build.net), bones = bonesOf(person); return { person, bones, moves: movesOf(bones, person) }; };
/** Bones, moves, and for every mesh which bones it follows: for the moving picture. */
export function makeRig(build, meshes) {
  const { person, bones, moves } = rigOf(build), index = new Map(bones.map((b, i) => [b.name, i]));
  const skins = meshes.map((mesh) => {
    const joints = new Uint16Array((mesh.positions.length / 3) * 4), shares = new Float32Array(joints.length);
    weightsOf(mesh, person).forEach((own, v) => own.slice(0, 4).forEach(([bone, share], k) => { joints[v * 4 + k] = index.get(bone); shares[v * 4 + k] = share; }));
    return { joints, shares };
  });
  return { bones, moves, skins };
}

/** The file for a game: everything in one GLB. `flat`: plain colours and no pictures, for a cartoon look. */
export async function makeFile(build, meshes, { flat = false } = {}) {
  const { person, bones, moves } = rigOf(build), own = flat ? flatten(meshes) : meshes;
  const file = await personGlb(own, "person", { bones, weights: (mesh) => weightsOf(mesh, person), moves });
  return { file, report: { bytes: file.length, triangles: triangles(own), bones: bones.length, moves: moves.map((m) => m.name) } };
}
