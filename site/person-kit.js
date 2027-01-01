// Reads assets/people/kit.glb (made by tools/newbody_make.mjs from the free MakeHuman body) and
// turns choices (sliders, skin, hair, outfit) into a dressed person: plain lists of corners, faces
// and bones. No drawing here, so Node can test it.
export const SLIDERS = [
  ["shape", "Build", "Soft", "Broad"], ["height", "Height", "Short", "Tall"], ["muscle", "Muscle", "Slim", "Strong"], ["weight", "Weight", "Light", "Heavy"],
  ["shoulders", "Shoulders", "Narrow", "Wide"], ["hips", "Hips", "Narrow", "Wide"], ["legs", "Legs", "Short", "Long"],
  ["head", "Face", "Slim", "Round"], ["jaw", "Jaw", "Fine", "Square"], ["eyes", "Eyes", "Small", "Big"], ["nose", "Nose", "Small", "Strong"], ["mouth", "Lips", "Thin", "Full"],
].map(([id, name, low, high], i) => ({ id, name, low, high, face: i > 6 }));
export const MOODS = ["calm", "glad", "angry", "afraid", "tired"];
export const CHOICES = {
  skin: ["fair", "tan", "deep"], eyes: ["brown", "green", "blue"], hair: ["tail", "bob", "crop"],
  hairColour: ["black", "brown", "copper", "blond", "silver"], outfit: ["ranger", "courier"],
};
export const HAIR_TINT = { black: [44, 36, 34], brown: [116, 74, 48], copper: [190, 92, 44], blond: [226, 184, 122], silver: [214, 212, 212] };
const SKIN_TINT = { fair: [240, 222, 212], tan: [204, 160, 132], deep: [132, 90, 70] };
const SCARF_TINT = { ranger: [146, 58, 38], courier: [78, 108, 114] };
const CLOTH_TINT = {
  ranger: { jacket: [130, 180, 160], tshirt: [220, 150, 120], jeans: [130, 122, 112], boots: [255, 235, 215] },
  courier: { hoodie: [235, 130, 110], jeans: [160, 175, 215], boots: [190, 165, 150] },
};
/** Sliders that a saved file keeps alive: they do not move the bones. */
export const LIVE = ["muscle", "weight", "head", "jaw", "eyes", "nose", "mouth"];

export const DEFAULT = { person: 1, sliders: {}, skin: "tan", eyes: "green", hair: "tail", hairColour: "brown", outfit: "ranger", mood: "calm" };

/** Any object to a sound person: unknown values fall back, numbers are held between -1 and 1. */
export function cleanPerson(raw) {
  const from = raw && typeof raw === "object" ? raw : {}, out = { ...DEFAULT, sliders: {} };
  for (const [k, list] of Object.entries(CHOICES)) if (list.includes(from[k])) out[k] = from[k];
  if (MOODS.includes(from.mood)) out.mood = from.mood;
  for (const { id } of SLIDERS) { const v = Number(from.sliders?.[id]); out.sliders[id] = Number.isFinite(v) ? Math.max(-1, Math.min(1, Math.round(v * 100) / 100)) : 0; }
  return out;
}

export function readKit(buffer) {
  const length = new DataView(buffer).getUint32(12, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length))).extras.kit, start = 28 + length;
  const arr = (Type, [at, n]) => new Type(buffer.slice(start + at, start + at + n * Type.BYTES_PER_ELEMENT));
  const parts = Object.fromEntries(Object.entries(head.parts).map(([name, p]) => [name, {
    pos: arr(Float32Array, p.pos), nor: arr(Float32Array, p.nor), uv: arr(Float32Array, p.uv), tris: arr(Uint16Array, p.tris), joints: arr(Uint8Array, p.joints), weights: arr(Uint8Array, p.weights),
    shapes: Object.fromEntries(Object.entries(p.shapes).map(([k, [ids, d]]) => [k, { ids: arr(Uint16Array, ids), d: arr(Int16Array, d) }])),
  }]));
  const moods = Object.fromEntries([...MOODS.slice(1), "blink"].map((n) => [n, true]));
  return { bones: head.bones, parents: head.parents, joints: head.joints, jointShapes: head.jointShapes, outfits: head.outfits, parts, moods };
}

/** The shapes these sliders turn on: [name, how much]. */
const shapesOf = (sliders) => Object.entries(sliders).filter(([, v]) => v).map(([id, v]) => [`${id}${v < 0 ? "-" : "+"}`, Math.abs(v)]);

/** Where the corners of a part are at these sliders, with a mood over them. */
export function placePart(part, sliders, mood) {
  const out = Float32Array.from(part.pos);
  for (const [name, much] of [...shapesOf(sliders), ...(mood ? [[mood, 1]] : [])]) {
    const s = part.shapes[name];
    if (!s) continue;
    s.ids.forEach((v, i) => { for (let k = 0; k < 3; k += 1) out[v * 3 + k] += (s.d[i * 3 + k] / 20000) * much; });
  }
  return out;
}

/** Smooth normals of the moved corners; corners that share a place (a picture's seam) share one. */
export function normalsOf(part, P) {
  part.weld ||= (() => { const at = new Map(); return Array.from({ length: part.pos.length / 3 }, (_, i) => { const key = `${part.pos[i * 3].toFixed(4)},${part.pos[i * 3 + 1].toFixed(4)},${part.pos[i * 3 + 2].toFixed(4)}`; if (!at.has(key)) at.set(key, i); return at.get(key); }); })();
  const sum = new Float32Array(P.length), N = new Float32Array(P.length), { tris, weld } = part;
  for (let t = 0; t < tris.length; t += 3) {
    const [a, b, c] = [tris[t] * 3, tris[t + 1] * 3, tris[t + 2] * 3];
    const e = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], f = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (const v of [tris[t], tris[t + 1], tris[t + 2]]) for (let k = 0; k < 3; k += 1) sum[weld[v] * 3 + k] += n[k];
  }
  for (let i = 0; i < weld.length; i += 1) {
    const w = weld[i] * 3, l = Math.hypot(sum[w], sum[w + 1], sum[w + 2]);
    for (let k = 0; k < 3; k += 1) N[i * 3 + k] = l ? sum[w + k] / l : part.nor[i * 3 + k];
  }
  return N;
}

/** The parts this person wears: [mesh name, how it looks, the part]. */
export function piecesOf(kit, person) {
  const P = kit.parts, hair = `hair-${person.hair}`;
  return [["head", "head", P[`head-${person.outfit}`]], ["arms", "arms", P[`hands-${person.outfit}`]], ...["eyes", "iris", "brow", "lash"].map((n) => [n, n, P[n]]), [hair, hair, P[hair]], ...kit.outfits[person.outfit].map((n) => [n, n, P[n]])];
}

/** `morphs`: names of moods or sliders to give as shape changes. */
export function buildPerson(kit, raw, { morphs = Object.keys(kit.moods) } = {}) {
  const person = cleanPerson(raw);
  const meshes = piecesOf(kit, person).map(([name, mat, part]) => {
    const positions = placePart(part, person.sliders), normals = normalsOf(part, positions), changes = {};
    for (const m of morphs) {
      const to = kit.moods[m] ? placePart(part, person.sliders, m) : placePart(part, { ...person.sliders, [m]: (person.sliders[m] || 0) + 1 });
      const delta = to.map((v, i) => v - positions[i]);
      // Only what really moves something is kept.
      if (!delta.some((v) => Math.abs(v) > 1e-4)) continue;
      const turned = normalsOf(part, to);
      changes[m] = { positions: delta, normals: turned.map((v, i) => v - normals[i]) };
    }
    return { name, mat, both: mat.startsWith("hair") || mat === "jacket" || mat === "tshirt" || mat === "hoodie" || mat.startsWith("scarf"), positions, normals, uv: part.uv, indices: part.tris, joints: part.joints, weights: part.weights, morphs: changes };
  });
  const moved = shapesOf(person.sliders);
  const joints = kit.joints.map((p, i) => p.map((v, k) => v + moved.reduce((s, [name, much]) => s + (kit.jointShapes[name]?.[i * 3 + k] || 0) * much, 0)));
  let height = 0;
  const top = meshes.find((m) => m.mat.startsWith("hair")).positions;
  for (let i = 1; i < top.length; i += 3) height = Math.max(height, top[i]);
  return { person, meshes, joints, bones: kit.bones, parents: kit.parents, height, triangles: meshes.reduce((s, m) => s + m.indices.length / 3, 0) };
}

/** The picture files of a mesh and how it takes light. */
export function lookOf(person, mat) {
  const file = (n) => `assets/people/body-${n}`;
  if (mat === "head" || mat === "arms") return { colour: file("skin.jpg"), normal: file("skin-normal.jpg"), tint: SKIN_TINT[person.skin], rough: 0.62, metal: 0 };
  if (mat === "eyes") return { colour: file("eye.jpg"), rough: 0.2, metal: 0 };
  if (mat === "iris") return { colour: file(`iris-${person.eyes}.jpg`), rough: 0.15, metal: 0 };
  const tint = HAIR_TINT[person.hairColour];
  if (mat.startsWith("hair")) return { colour: file(`${mat}.png`), tint, rough: 0.6, metal: 0, cut: 0.4 };
  if (mat === "brow") return { colour: file("brow.png"), tint: tint.map((v) => v * 0.8), rough: 0.8, metal: 0, soft: true };
  if (mat === "lash") return { colour: file("lash.png"), tint: [40, 30, 28], rough: 0.7, metal: 0, soft: true };
  // The scarf is plain cloth: the t-shirt's weave in its own colour.
  if (mat.startsWith("scarf")) return { colour: file("tshirt.jpg"), tint: SCARF_TINT[person.outfit], rough: 0.95, metal: 0 };
  // The free files have no detail picture for the boots and the hoodie.
  const detail = ["jacket", "tshirt", "jeans"].includes(mat) ? { normal: file(`${mat}-normal.jpg`) } : {};
  return { colour: file(`${mat}.jpg`), ...detail, tint: CLOTH_TINT[person.outfit][mat], rough: 0.85, metal: 0 };
}
