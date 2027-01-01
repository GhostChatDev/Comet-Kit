// Reads a finished GLB with bones and moves, and says where every point of it is at any moment of a move.
// The viewer draws from this and the checks measure from it, so both see exactly the file that is downloaded.
const KIND = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const ONE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** Two 4 x 4 tables, columns first as glTF writes them: first b, then a. */
export function times(a, b) {
  const out = new Array(16);
  for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return out;
}
function tableOf({ translation: [x, y, z] = [0, 0, 0], rotation: [a, b, c, d] = [0, 0, 0, 1], scale: [i, j, k] = [1, 1, 1] }) {
  return [(1 - 2 * (b * b + c * c)) * i, 2 * (a * b + c * d) * i, 2 * (a * c - b * d) * i, 0, 2 * (a * b - c * d) * j, (1 - 2 * (a * a + c * c)) * j, 2 * (b * c + a * d) * j, 0, 2 * (a * c + b * d) * k, 2 * (b * c - a * d) * k, (1 - 2 * (a * a + b * b)) * k, 0, x, y, z, 1];
}

/** { json, read(accessor), bytesOf(view), moves: [{ name, loop, seconds, channels }], parents } */
export function readMoving(glb) {
  const bytes = glb instanceof Uint8Array ? glb : new Uint8Array(glb), head = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), long = head.getUint32(12, true), base = 28 + long;
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + long))), kept = new Map();
  const bytesOf = (view) => { const { byteOffset = 0, byteLength } = json.bufferViews[view]; return bytes.subarray(base + byteOffset, base + byteOffset + byteLength); };
  const plain = (view, offset, type, count, wide) => { const [Type] = KIND[type], own = bytesOf(view), size = count * wide * Type.BYTES_PER_ELEMENT, step = json.bufferViews[view].byteStride; if (step && step !== wide * Type.BYTES_PER_ELEMENT) throw new Error("this file lays its points out in a way that is not read here"); return new Type(own.slice(offset, offset + size).buffer); };
  const read = (at) => {
    if (kept.has(at)) return kept.get(at);
    const a = json.accessors[at], wide = WIDE[a.type], [Type, top] = KIND[a.componentType];
    let out = a.bufferView === undefined ? new Type(a.count * wide) : plain(a.bufferView, a.byteOffset || 0, a.componentType, a.count, wide);
    if (a.sparse) { const { count, indices, values } = a.sparse, ids = plain(indices.bufferView, indices.byteOffset || 0, indices.componentType, count, 1), new_ = plain(values.bufferView, values.byteOffset || 0, a.componentType, count, wide); ids.forEach((id, i) => { for (let k = 0; k < wide; k += 1) out[id * wide + k] = new_[i * wide + k]; }); }
    if (a.normalized) out = Float32Array.from(out, (v) => v / top);
    kept.set(at, out);
    return out;
  };
  const parents = json.nodes.map(() => -1);
  json.nodes.forEach((n, i) => n.children?.forEach((c) => { parents[c] = i; }));
  const moves = (json.animations ?? []).map((a) => {
    const channels = a.channels.filter((c) => c.target.path !== "scale").map(({ sampler, target }) => ({ node: target.node, path: target.path, times: read(a.samplers[sampler].input), values: read(a.samplers[sampler].output) }));
    return { name: a.name.replace(/-loop$/, ""), loop: /-loop$|^(idle|walk|run)$/.test(a.name), seconds: Math.max(...channels.map((c) => c.times.at(-1))), channels };
  });
  return { json, read, bytesOf, parents, moves };
}

function valueAt({ times: clock, values, path }, t) {
  const wide = values.length / clock.length;
  let i = 0;
  while (i < clock.length - 2 && clock[i + 1] < t) i += 1;
  const k = Math.min(1, Math.max(0, (t - clock[i]) / (clock[i + 1] - clock[i] || 1))), a = values.subarray(i * wide, (i + 1) * wide), b = values.subarray((i + 1) * wide, (i + 2) * wide), turn = path === "rotation" && a.reduce((s, v, n) => s + v * b[n], 0) < 0 ? -1 : 1;
  const out = Array.from(a, (v, n) => v * (1 - k) + turn * b[n] * k);
  if (path !== "rotation") return out;
  const l = Math.hypot(...out) || 1;
  return out.map((v) => v / l);
}

/** Where every node stands, `t` seconds into a move (none: as the file rests). */
export function placed(file, move, t = 0) {
  const own = file.json.nodes.map((n) => ({ ...n })), out = [];
  for (const c of move?.channels ?? []) if (c.path !== "weights") own[c.node][c.path] = valueAt(c, t);
  const at = (i) => (out[i] ??= file.parents[i] < 0 ? tableOf(own[i]) : times(at(file.parents[i]), tableOf(own[i])));
  own.forEach((_, i) => at(i));
  return out;
}

/** Every drawn piece: { node, name, positions, joints, weights, skin }. */
export const piecesOf = (file) => file.json.nodes.flatMap((n, node) => (n.mesh === undefined ? [] : file.json.meshes[n.mesh].primitives.map((p) => ({ node, name: n.name ?? "", positions: file.read(p.attributes.POSITION), ...(n.skin === undefined ? {} : { skin: n.skin, joints: file.read(p.attributes.JOINTS_0), weights: file.read(p.attributes.WEIGHTS_0) }) }))));

/** `pick(piece)` gives the numbers of the points wanted; out comes one list of x, y, z for each piece. */
export function pointsAt(file, pieces, world, pick) {
  const skins = (file.json.skins ?? []).map((s) => { const undo = file.read(s.inverseBindMatrices); return s.joints.map((j, i) => times(world[j], undo.subarray(i * 16, i * 16 + 16))); });
  return pieces.map((piece) => {
    const ids = pick(piece), out = new Float32Array(ids.length * 3);
    ids.forEach((v, n) => {
      const [x, y, z] = piece.positions.subarray(v * 3, v * 3 + 3), add = (m, w) => { for (let r = 0; r < 3; r += 1) out[n * 3 + r] += w * (m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]); };
      if (piece.skin === undefined) add(world[piece.node] ?? ONE, 1);
      else for (let k = 0; k < 4; k += 1) { const w = piece.weights[v * 4 + k]; if (w) add(skins[piece.skin][piece.joints[v * 4 + k]], w); }
    });
    return out;
  });
}
