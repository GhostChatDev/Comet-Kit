// Self-contained glTF 2.0 binary (.glb) exporter with UVs, normals, tangents,
// and embedded PBR textures (baseColor, normalTexture, metallicRoughnessTexture, occlusionTexture).
// Pure JS (no external deps). Matches glTF 2.0 spec so Blender, Godot, and Three.js open it directly.

function bounds(arr, stride = 3) {
  const min = new Array(stride).fill(Infinity);
  const max = new Array(stride).fill(-Infinity);
  for (let i = 0; i < arr.length; i += stride) {
    for (let c = 0; c < stride; c += 1) {
      const v = arr[i + c];
      if (v < min[c]) min[c] = v;
      if (v > max[c]) max[c] = v;
    }
  }
  return { min, max };
}

/**
 * Pack named bust parts and procedural PNG texture sets into one GLB buffer.
 * Each texture set in `textures` has `{ baseColorPng, normalPng, ormPng }` (Uint8Array PNGs).
 */
export function exportPbrGlb({ name = "lantern_keeper_bust", parts, textures }) {
  const chunks = [];
  let byteLength = 0;
  const push = (bytes) => {
    while (byteLength % 4) { chunks.push(new Uint8Array([0])); byteLength += 1; }
    const u8 = bytes instanceof Uint8Array
      ? bytes
      : new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const offset = byteLength;
    chunks.push(u8);
    byteLength += u8.length;
    return { offset, length: u8.length };
  };

  const bufferViews = [];
  const accessors = [];
  const images = [];
  const gltfTextures = [];
  const materials = [];
  const meshes = [];
  const nodes = [];
  const matIndexByName = new Map();

  const addImageTex = (pngBytes) => {
    const { offset, length } = push(pngBytes);
    const bv = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: length });
    const imgIdx = images.length;
    images.push({ bufferView: bv, mimeType: "image/png" });
    const texIdx = gltfTextures.length;
    gltfTextures.push({ source: imgIdx, sampler: 0 });
    return texIdx;
  };

  // Embed unique materials referenced by parts.
  for (const part of parts) {
    const key = part.emissive ? `${part.material}_emissive` : part.material;
    if (matIndexByName.has(key)) continue;
    const t = textures[part.material];
    const bcTex = addImageTex(t.baseColorPng);
    const nrmTex = addImageTex(t.normalPng);
    const ormTex = addImageTex(t.ormPng);
    const mat = {
      name: key,
      pbrMetallicRoughness: {
        baseColorFactor: [1, 1, 1, 1],
        baseColorTexture: { index: bcTex },
        metallicFactor: 1,
        roughnessFactor: 1,
        metallicRoughnessTexture: { index: ormTex },
      },
      normalTexture: { index: nrmTex, scale: 1.0 },
      occlusionTexture: { index: ormTex, strength: 0.75 },
    };
    if (part.emissive) {
      mat.emissiveFactor = [1.0, 0.72, 0.30];
    }
    matIndexByName.set(key, materials.length);
    materials.push(mat);
  }

  for (const part of parts) {
    const m = part.mesh;
    const key = part.emissive ? `${part.material}_emissive` : part.material;
    const matIdx = matIndexByName.get(key);

    const posBuf = push(m.pos);
    const posBv = bufferViews.push({ buffer: 0, byteOffset: posBuf.offset, byteLength: posBuf.length, target: 34962 }) - 1;
    const pb = bounds(m.pos, 3);
    const posAcc = accessors.push({
      bufferView: posBv, componentType: 5126, count: m.pos.length / 3, type: "VEC3", min: pb.min, max: pb.max,
    }) - 1;

    const nrmBuf = push(m.nrm);
    const nrmBv = bufferViews.push({ buffer: 0, byteOffset: nrmBuf.offset, byteLength: nrmBuf.length, target: 34962 }) - 1;
    const nrmAcc = accessors.push({
      bufferView: nrmBv, componentType: 5126, count: m.nrm.length / 3, type: "VEC3",
    }) - 1;

    const uvBuf = push(m.uv);
    const uvBv = bufferViews.push({ buffer: 0, byteOffset: uvBuf.offset, byteLength: uvBuf.length, target: 34962 }) - 1;
    const uvAcc = accessors.push({
      bufferView: uvBv, componentType: 5126, count: m.uv.length / 2, type: "VEC2",
    }) - 1;

    const tanBuf = push(m.tan);
    const tanBv = bufferViews.push({ buffer: 0, byteOffset: tanBuf.offset, byteLength: tanBuf.length, target: 34962 }) - 1;
    const tanAcc = accessors.push({
      bufferView: tanBv, componentType: 5126, count: m.tan.length / 4, type: "VEC4",
    }) - 1;

    const idxBuf = push(m.idx);
    const idxBv = bufferViews.push({ buffer: 0, byteOffset: idxBuf.offset, byteLength: idxBuf.length, target: 34963 }) - 1;
    const idxAcc = accessors.push({
      bufferView: idxBv, componentType: 5125, count: m.idx.length, type: "SCALAR",
    }) - 1;

    const meshIdx = meshes.length;
    meshes.push({
      name: part.name,
      primitives: [{
        attributes: { POSITION: posAcc, NORMAL: nrmAcc, TEXCOORD_0: uvAcc, TANGENT: tanAcc },
        indices: idxAcc,
        material: matIdx,
      }],
    });
    nodes.push({ name: part.name, mesh: meshIdx });
  }

  const json = {
    asset: { version: "2.0", generator: "Comet Kit Detailed 3D" },
    scene: 0,
    scenes: [{ name, nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes,
    materials,
    textures: gltfTextures,
    images,
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
    accessors,
    bufferViews,
    buffers: [{ byteLength }],
  };

  let jsonStr = JSON.stringify(json);
  while (jsonStr.length % 4) jsonStr += " ";
  const jsonBuf = new TextEncoder().encode(jsonStr);
  while (byteLength % 4) { chunks.push(new Uint8Array([0])); byteLength += 1; }

  const total = 12 + 8 + jsonBuf.length + 8 + byteLength;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true); // glTF
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonBuf.length, true);
  view.setUint32(16, 0x4e4f534a, true); // JSON
  out.set(jsonBuf, 20);
  let off = 20 + jsonBuf.length;
  view.setUint32(off, byteLength, true);
  view.setUint32(off + 4, 0x004e4942, true); // BIN\0
  off += 8;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}

/** Read back GLB header, JSON chunk, vertex/triangle counts, and bounds for verification. */
export function inspectGlb(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const view = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  const length = view.getUint32(8, true);
  const jsonLen = view.getUint32(12, true);
  const jsonType = view.getUint32(16, true);
  if (magic !== 0x46546c67 || version !== 2 || jsonType !== 0x4e4f534a) {
    throw new Error("Invalid GLB header");
  }
  const json = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + jsonLen)));
  let tris = 0, verts = 0;
  let hasUv = true, hasTangent = true, hasNormal = true;
  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      const attrs = prim.attributes || {};
      if (attrs.TEXCOORD_0 === undefined) hasUv = false;
      if (attrs.TANGENT === undefined) hasTangent = false;
      if (attrs.NORMAL === undefined) hasNormal = false;
      verts += json.accessors[attrs.POSITION]?.count || 0;
      tris += (json.accessors[prim.indices]?.count || 0) / 3;
    }
  }
  return {
    bytes: length,
    nodes: (json.nodes || []).map((n) => n.name),
    materials: (json.materials || []).map((m) => m.name),
    imageCount: (json.images || []).length,
    textureCount: (json.textures || []).length,
    verts,
    tris,
    hasUv,
    hasTangent,
    hasNormal,
  };
}
