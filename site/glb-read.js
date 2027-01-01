// Reads a GLB that our own writer made (smooth/sculpt/skin-glb.js): one skin, whole pictures inside, moves as turns and places of bones.
const KINDS = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

/** bytes -> { meshes: [{ positions, normals, uv, joints, shares, index, picture (PNG bytes), rough }], bones: [{ name, parent, at }], moves: [{ name, loop, tracks: [{ bone, path, times, values }] }] }. */
export function readGlb(bytes) {
  // A plain view, also of a Buffer of Node: a slice of it is then a copy of its own.
  const data = ArrayBuffer.isView(bytes) ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) : new Uint8Array(bytes), head = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (head.getUint32(0, true) !== 0x46546c67) throw new Error("This is no GLB file.");
  const long = head.getUint32(12, true), doc = JSON.parse(new TextDecoder().decode(data.subarray(20, 20 + long))), start = 28 + long;
  const part = (n) => { const v = doc.bufferViews[n]; return data.slice(start + (v.byteOffset || 0), start + (v.byteOffset || 0) + v.byteLength); };
  const list = (n) => { const a = doc.accessors[n], raw = new KINDS[a.componentType](part(a.bufferView).buffer, 0, a.count * WIDE[a.type]); return a.normalized ? Float32Array.from(raw, (v) => v / 255) : raw; };
  const joints = doc.skins[0].joints, place = new Map(joints.map((node, i) => [node, i])), up = new Map(joints.flatMap((node) => (doc.nodes[node].children || []).map((c) => [c, node])));
  const bones = []; for (const node of joints) { const parent = up.has(node) ? bones[place.get(up.get(node))] : null, own = doc.nodes[node].translation; bones.push({ name: doc.nodes[node].name, parent: parent?.name || "", at: own.map((v, k) => v + (parent ? parent.at[k] : 0)), own }); }
  const meshes = doc.meshes[0].primitives.map(({ attributes: a, indices, material }) => {
    const m = doc.materials[material], map = m.pbrMetallicRoughness.baseColorTexture;
    return { positions: list(a.POSITION), normals: list(a.NORMAL), uv: list(a.TEXCOORD_0), joints: list(a.JOINTS_0), shares: list(a.WEIGHTS_0), index: list(indices), picture: map ? part(doc.images[doc.textures[map.index].source].bufferView) : null, rough: m.pbrMetallicRoughness.roughnessFactor };
  });
  const moves = (doc.animations || []).map(({ name, samplers, channels }) => ({ name: name.replace(/-loop$/, ""), loop: name.endsWith("-loop"), tracks: channels.map(({ sampler, target }) => ({ bone: doc.nodes[target.node].name, path: target.path, times: list(samplers[sampler].input), values: list(samplers[sampler].output) })) }));
  return { meshes, bones, moves };
}
