// Reads assets/people/kit.glb and turns choices (sliders, skin, hair, outfit) into a dressed
// person: plain lists of corners, faces and bones. No drawing here, so Node can test it.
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
/** Sliders that a saved file keeps alive: they do not move the bones. */
export const LIVE = ["muscle", "weight", "head", "jaw", "eyes", "nose", "mouth"];

export const DEFAULT = { person: 1, sliders: {}, skin: "tan", eyes: "green", hair: "tail", hairColour: "brown", outfit: "ranger", mood: "calm" };

/** Any object to a sound person: unknown words and wild numbers fall back to the usual. */
export function cleanPerson(raw) {
  const from = raw && typeof raw === "object" ? raw : {}, out = { ...DEFAULT, sliders: {} };
  for (const [k, list] of Object.entries(CHOICES)) if (list.includes(from[k])) out[k] = from[k];
  if (MOODS.includes(from.mood)) out.mood = from.mood;
  for (const { id } of SLIDERS) { const v = Number(from.sliders?.[id]); out.sliders[id] = Number.isFinite(v) ? Math.max(-1, Math.min(1, Math.round(v * 100) / 100)) : 0; }
  return out;
}

const TYPES = { Float32Array, Uint16Array, Int16Array, Uint8Array };

export function readKit(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error("This is not a people kit.");
  const long = view.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, long))), start = 28 + long;
  const get = ([n, type]) => { const v = json.bufferViews[n], T = TYPES[type]; return new T(buffer, start + v.byteOffset, v.byteLength / T.BYTES_PER_ELEMENT); };
  const open = (x) => (Array.isArray(x) && x.length === 2 && TYPES[x[1]] ? get(x) : Array.isArray(x) ? x.map(open) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, open(v)])) : x);
  const kit = open(json.extras.kit), count = kit.net.length / 3, near = Array.from({ length: count }, () => new Set()), Q = kit.quads;
  for (let i = 0; i < Q.length; i += 4) for (let k = 0; k < 4; k += 1) { const a = Q[i + k], b = Q[i + ((k + 1) % 4)]; near[a].add(b); near[b].add(a); }
  // Neighbours in one flat list: quick to walk on every change of a slider.
  kit.nearFrom = new Uint32Array(count + 1);
  const flat = [];
  near.forEach((s, i) => { flat.push(...s); kit.nearFrom[i + 1] = flat.length; });
  kit.nearList = Uint16Array.from(flat);
  return kit;
}

function shift(P, move, v) {
  const { ids, d, step } = move, k = v * step;
  for (let i = 0; i < ids.length; i += 1) { const a = ids[i] * 3; P[a] += d[i * 3] * k; P[a + 1] += d[i * 3 + 1] * k; P[a + 2] += d[i * 3 + 2] * k; }
}

function unitAll(N) { for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N; }

function netNormals(P, Q) {
  const N = new Float32Array(P.length);
  for (let i = 0; i < Q.length; i += 4) {
    const [a, b, c, d] = [Q[i] * 3, Q[i + 1] * 3, Q[i + 2] * 3, Q[i + 3] * 3];
    const ex = P[c] - P[a], ey = P[c + 1] - P[a + 1], ez = P[c + 2] - P[a + 2], fx = P[d] - P[b], fy = P[d + 1] - P[b + 1], fz = P[d + 2] - P[b + 2];
    const x = ey * fz - ez * fy, y = ez * fx - ex * fz, z = ex * fy - ey * fx;
    for (const v of [a, b, c, d]) { N[v] += x; N[v + 1] += y; N[v + 2] += z; }
  }
  return unitAll(N);
}

function calm(kit, N, rounds = 6) {
  let now = N;
  for (let r = 0; r < rounds; r += 1) {
    const next = Float32Array.from(now);
    for (let i = 0; i + 1 < kit.nearFrom.length; i += 1) for (let j = kit.nearFrom[i]; j < kit.nearFrom[i + 1]; j += 1) { const v = kit.nearList[j] * 3; next[i * 3] += now[v]; next[i * 3 + 1] += now[v + 1]; next[i * 3 + 2] += now[v + 2]; }
    now = unitAll(next);
  }
  return now;
}

/** The body net at these sliders and moods, with its joints. */
export function shapeNet(kit, sliders = {}, moods = {}) {
  const P = Float32Array.from(kit.net), points = Float32Array.from(kit.points);
  for (const [id, v] of Object.entries(sliders)) if (v) { shift(P, kit.sliders[id].net, v); kit.sliders[id].points.forEach((d, i) => { points[i] += d * v; }); }
  for (const [id, v] of Object.entries(moods)) if (v) shift(P, kit.moods[id].net, v);
  const normals = netNormals(P, kit.quads);
  return { positions: P, normals, calm: calm(kit, normals), points };
}

/** Where the corners of a piece lie on a shaped net. */
export function placePiece(kit, piece, net) {
  const out = new Float32Array(piece.count * 3), P = net.positions;
  if (piece.ids) {
    for (let i = 0; i < piece.count; i += 1) for (let k = 0; k < 3; k += 1) { const v = piece.ids[i] * 3 + k; out[i * 3 + k] = P[v] + net.calm[v] * piece.off[i]; }
    return out;
  }
  const base = kit.net, m = piece.many;
  for (let i = 0; i < piece.count; i += 1) for (let k = 0; k < 3; k += 1) {
    let s = piece.at[i * 3 + k];
    for (let j = 0; j < m; j += 1) { const v = piece.near[i * m + j] * 3 + k; s += (P[v] - base[v]) * piece.nearW[i * m + j]; }
    out[i * 3 + k] = s;
  }
  return out;
}

// Corners that are one place but lie apart in the picture share one normal.
function welds(piece) {
  if (piece.weld) return piece.weld;
  const seen = new Map();
  piece.weld = Uint32Array.from({ length: piece.count }, (_, i) => {
    const key = piece.ids ? `${piece.ids[i]},${piece.off[i].toFixed(5)}` : `${piece.at[i * 3].toFixed(5)},${piece.at[i * 3 + 1].toFixed(5)},${piece.at[i * 3 + 2].toFixed(5)}`;
    if (!seen.has(key)) seen.set(key, seen.size);
    return seen.get(key);
  });
  return piece.weld;
}

function pieceNormals(piece, P) {
  const weld = welds(piece), sum = new Float32Array(piece.count * 3), T = piece.tris, out = new Float32Array(piece.count * 3);
  for (let i = 0; i < T.length; i += 3) {
    const [a, b, c] = [T[i] * 3, T[i + 1] * 3, T[i + 2] * 3], ex = P[b] - P[a], ey = P[b + 1] - P[a + 1], ez = P[b + 2] - P[a + 2], fx = P[c] - P[a], fy = P[c + 1] - P[a + 1], fz = P[c + 2] - P[a + 2];
    const x = ey * fz - ez * fy, y = ez * fx - ex * fz, z = ex * fy - ey * fx;
    for (const v of [T[i], T[i + 1], T[i + 2]]) { const w = weld[v] * 3; sum[w] += x; sum[w + 1] += y; sum[w + 2] += z; }
  }
  for (let i = 0; i < piece.count; i += 1) for (let k = 0; k < 3; k += 1) out[i * 3 + k] = sum[weld[i] * 3 + k];
  return unitAll(out);
}

/** An eye: the front of a ball with a small bulge, looking along +z. */
function eyeBalls(kit, points) {
  const [x, y, z, r] = points.slice(kit.bones.length * 3), around = 20, down = 8, positions = [], normals = [], uv = [], indices = [];
  for (const side of [1, -1]) {
    const first = positions.length / 3;
    for (let j = 0; j <= down; j += 1) for (let i = 0; i < around; i += 1) {
      const a = (j / down) ** 1.2 * 1.75, b = (i / around) * 2 * Math.PI, n = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)], rad = r * (1 + 0.05 * Math.max(0, Math.cos(a / 0.35)) * (a < 0.55 ? 1 : 0));
      positions.push(side * x + n[0] * rad, y + n[1] * rad, z + n[2] * rad); normals.push(...n);
      uv.push(0.5 + (n[0] + side * 0.02) / 2, 0.5 - (n[1] + 0.02) / 2);
    }
    for (let j = 0; j < down; j += 1) for (let i = 0; i < around; i += 1) { const at = (p, q) => first + q * around + (p % around); indices.push(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i + 1, j)); }
  }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), uv: Float32Array.from(uv), indices: Uint16Array.from(indices) };
}

/** Which pieces this person wears, and which faces of the arms are seen. */
export function piecesOf(kit, person) {
  const outfit = kit.outfits[person.outfit], { arms } = kit, from = outfit.skinFrom;
  const first = arms.rows.findIndex((r) => r >= from);
  const head = person.hair === "bob" ? { ...kit.head, tris: kit.head.tris.subarray(0, kit.head.earFrom * 3) } : kit.head;
  return [head, { ...arms, weld: undefined, tris: arms.tris.subarray(first * 3) }, kit.brow, kit.lash, ...kit.hair[person.hair], ...outfit.pieces];
}

/** `morphs`: names of moods or sliders to give as shape changes. */
export function buildPerson(kit, raw, { morphs = Object.keys(kit.moods) } = {}) {
  const person = cleanPerson(raw), net = shapeNet(kit, person.sliders), groups = new Map();
  const changed = morphs.map((name) => ({ name, net: kit.moods[name] ? shapeNet(kit, person.sliders, { [name]: 1 }) : shapeNet(kit, { ...person.sliders, [name]: person.sliders[name] + 1 }) }));
  const cloth = (p) => !p.normals && p !== kit.head && p.name !== "head" && p.name !== "arms";
  const normalsAt = (p, P, at) => {
    if (cloth(p)) return pieceNormals(p, P);
    if (p.normals) return p.normals;
    const out = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 1) out.set(at.normals.subarray(p.ids[i] * 3, p.ids[i] * 3 + 3), i * 3);
    return out;
  };
  for (const p of piecesOf(kit, person)) {
    const P = placePiece(kit, p, net), N = normalsAt(p, P, net), id = p.cut === undefined ? p.mat : `${p.mat}${p.cut}`;
    if (!groups.has(id)) groups.set(id, { name: id, mat: p.mat, both: !!p.both, cut: p.cut, positions: [], normals: [], uv: [], indices: [], joints: [], weights: [], morphs: Object.fromEntries(morphs.map((n) => [n, { positions: [], normals: [] }])) });
    const g = groups.get(id), start = g.positions.length / 3;
    const add = (list, from) => { for (let i = 0; i < from.length; i += 1) list.push(from[i]); };
    add(g.positions, P); add(g.normals, N); add(g.uv, p.uv);
    for (const t of p.tris) g.indices.push(t + start);
    if (p.ids) for (const v of p.ids) for (let k = 0; k < 4; k += 1) { g.joints.push(kit.joints[v * 4 + k]); g.weights.push(kit.weights[v * 4 + k]); }
    else { add(g.joints, p.joints); add(g.weights, p.weights); }
    if (p.both) g.both = true;
    for (const c of changed) {
      const Q = placePiece(kit, p, c.net), M = normalsAt(p, Q, c.net), to = g.morphs[c.name];
      for (let i = 0; i < Q.length; i += 1) { to.positions.push(Q[i] - P[i]); to.normals.push(M[i] - N[i]); }
    }
  }
  const eyes = eyeBalls(kit, net.points), count = eyes.positions.length / 3;
  // The eyeballs move and grow with the face, so they carry the same shape changes.
  const eyeMorphs = Object.fromEntries(changed.map((c) => {
    const e = eyeBalls(kit, c.net.points);
    return [c.name, { positions: e.positions.map((v, i) => v - eyes.positions[i]), normals: e.normals.map((v, i) => v - eyes.normals[i]) }];
  }).filter(([, m]) => m.positions.some((v) => Math.abs(v) > 1e-4)));
  const meshes = [...groups.values()].map((g) => ({
    ...g, positions: Float32Array.from(g.positions), normals: Float32Array.from(g.normals), uv: Float32Array.from(g.uv), indices: Uint16Array.from(g.indices), joints: Uint8Array.from(g.joints), weights: Uint8Array.from(g.weights),
    // Only what really moves something is kept.
    morphs: Object.fromEntries(Object.entries(g.morphs).filter(([, m]) => m.positions.some((v) => Math.abs(v) > 1e-4)).map(([n, m]) => [n, { positions: Float32Array.from(m.positions), normals: Float32Array.from(m.normals) }])),
  }));
  meshes.push({ name: "eyes", mat: "eyes", both: false, ...eyes, joints: Uint8Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : kit.bones.indexOf("head"))), weights: Uint8Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 255)), morphs: eyeMorphs });
  const joints = kit.bones.map((_, i) => [...net.points.subarray(i * 3, i * 3 + 3)]);
  let height = 0;
  const head = meshes.find((m) => m.mat === "head").positions;
  for (let i = 1; i < head.length; i += 3) height = Math.max(height, head[i]);
  return { person, meshes, joints, bones: kit.bones, parents: kit.parents, height, triangles: meshes.reduce((s, m) => s + m.indices.length / 3, 0) };
}

/** The picture files of a mesh and how it takes light. */
export function lookOf(person, mat) {
  const file = (n) => `assets/people/${n}`, set = (n) => ({ colour: file(`${n}-colour.jpg`), normal: file(`${n}-normal.jpg`), orm: file(`${n}-orm.jpg`) });
  if (mat === "head" || mat === "arms") return { ...set(mat), colour: file(`${mat}-${person.skin}-colour.jpg`), rough: 1, metal: 0 };
  if (mat === "eyes") return { colour: file(`eye-${person.eyes}-colour.jpg`), rough: 0.18, metal: 0 };
  const tint = HAIR_TINT[person.hairColour];
  if (mat.startsWith("hair")) return { colour: file(`${mat}-colour.png`), normal: file(`${mat}-normal.jpg`), tint, rough: 0.52, metal: 0, cut: 0.5 };
  if (mat === "brow") return { colour: file("brow-colour.png"), tint: tint.map((v) => v * 0.85), rough: 0.8, metal: 0, soft: true };
  if (mat === "lash") return { tint: [26, 18, 16], rough: 0.7, metal: 0 };
  return { ...set(`${person.outfit}-${mat}`), rough: 1, metal: 1 };
}
