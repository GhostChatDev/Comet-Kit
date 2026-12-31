// The person as one plain GLB: every mesh with its colour, normal and roughness pictures, cut
// out or see-through where its picture has alpha. Static: bones are not written yet.
import { addTangents } from "../tangents.js";

const FLOAT = 5126;
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });

function chunk(name, data) {
  const out = new Uint8Array(12 + data.length), view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i += 1) out[4 + i] = name.charCodeAt(i);
  out.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i += 1) c = crcTable[(c ^ out[i]) & 255] ^ (c >>> 8);
  view.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0);
  return out;
}

const join = (parts) => {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  parts.reduce((at, p) => { out.set(p, at); return at + p.length; }, 0);
  return out;
};

/** A PNG of an { w, h, rgb } or { w, h, rgba } picture. */
export async function picturePng({ w, h, rgb, rgba }) {
  const data = rgba || rgb, n = rgba ? 4 : 3, rows = new Uint8Array(h * (w * n + 1));
  // Each row as the difference from the pixel before: skin and cloth pack far better so.
  for (let y = 0; y < h; y += 1) {
    const at = y * (w * n + 1);
    rows[at] = 1;
    for (let x = 0; x < w * n; x += 1) rows[at + 1 + x] = (data[y * w * n + x] - (x >= n ? data[y * w * n + x - n] : 0)) & 255;
  }
  const packed = new Uint8Array(await new Response(new Blob([rows]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
  const head = new Uint8Array(13), view = new DataView(head.buffer);
  view.setUint32(0, w);
  view.setUint32(4, h);
  head.set([8, rgba ? 6 : 2, 0, 0, 0], 8);
  return join([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk("IHDR", head), chunk("IDAT", packed), chunk("IEND", new Uint8Array(0))]);
}

const linear = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };

export async function personGlb(meshes, name = "person") {
  const views = [], accessors = [], parts = [], materials = [], images = [], primitives = [], pictures = new Map();
  let long = 0;
  const view = (bytes, target) => {
    views.push({ buffer: 0, byteOffset: long, byteLength: bytes.length, ...(target ? { target } : {}) });
    const pad = (4 - (bytes.length % 4)) % 4;
    parts.push(bytes, new Uint8Array(pad));
    long += bytes.length + pad;
    return views.length - 1;
  };
  const add = (array, type, count, extra = {}, componentType = FLOAT, target = 34962) => {
    accessors.push({ bufferView: view(new Uint8Array(array.buffer, array.byteOffset, array.byteLength), target), componentType, count, type, ...extra });
    return accessors.length - 1;
  };
  const texture = async (picture) => {
    if (!pictures.has(picture)) {
      pictures.set(picture, images.length);
      images.push({ mimeType: "image/png", bufferView: view(await picturePng(picture)) });
    }
    return { index: pictures.get(picture) };
  };
  for (const mesh of meshes) {
    if (!mesh.indices.length) continue;
    const count = mesh.positions.length / 3, positions = Float32Array.from(mesh.positions);
    const low = [0, 1, 2].map((k) => positions.reduce((m, v, i) => (i % 3 === k ? Math.min(m, v) : m), Infinity));
    const high = [0, 1, 2].map((k) => positions.reduce((m, v, i) => (i % 3 === k ? Math.max(m, v) : m), -Infinity));
    const attributes = { POSITION: add(positions, "VEC3", count, { min: low, max: high }), NORMAL: add(Float32Array.from(mesh.normals), "VEC3", count) };
    const colour = mesh.map ? [1, 1, 1] : (mesh.colour || [180, 180, 180]).map(linear);
    const pbr = { baseColorFactor: [...colour, 1], metallicFactor: 0, roughnessFactor: mesh.roughMap ? 1 : mesh.rough ?? 0.65 };
    const material = { name: `${mesh.kind || mesh.name || "part"} ${materials.length}`, pbrMetallicRoughness: pbr };
    if (mesh.uv && mesh.map) {
      attributes.TEXCOORD_0 = add(Float32Array.from(mesh.uv), "VEC2", count);
      pbr.baseColorTexture = await texture(mesh.map);
      if (mesh.roughMap) pbr.metallicRoughnessTexture = await texture(mesh.roughMap);
      if (mesh.normalMap) {
        // glTF wants four numbers per tangent; hair comes with three along the strand.
        const four = mesh.tangents?.length === count * 4 ? mesh.tangents : addTangents({ positions, normals: mesh.normals, uv: mesh.uv, indices: mesh.indices }).tangents;
        attributes.TANGENT = add(Float32Array.from(four), "VEC4", count);
        material.normalTexture = await texture(mesh.normalMap);
      }
      if (mesh.map.rgba) Object.assign(material, mesh.alphaTest ? { alphaMode: "MASK", alphaCutoff: mesh.alphaTest } : { alphaMode: "BLEND" });
    }
    if (mesh.both) material.doubleSided = true;
    materials.push(material);
    const indices = add(Uint32Array.from(mesh.indices), "SCALAR", mesh.indices.length, {}, 5125, 34963);
    primitives.push({ attributes, indices, material: materials.length - 1 });
  }
  const json = {
    asset: { version: "2.0", generator: "Comet Kit" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name, mesh: 0 }],
    meshes: [{ name, primitives }], materials, accessors, bufferViews: views, buffers: [{ byteLength: long }],
    ...(images.length ? { images, textures: images.map((_, source) => ({ source, sampler: 0 })), samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }] } : {}),
  };
  let text = new TextEncoder().encode(JSON.stringify(json));
  if (text.length % 4) text = join([text, new Uint8Array(4 - (text.length % 4)).fill(32)]);
  const head = new Uint8Array(20), at = new DataView(head.buffer);
  [0x46546c67, 2, 28 + text.length + long, text.length, 0x4e4f534a].forEach((v, i) => at.setUint32(i * 4, v, true));
  const bin = new Uint8Array(8), bv = new DataView(bin.buffer);
  bv.setUint32(0, long, true);
  bv.setUint32(4, 0x004e4942, true);
  return join([head, text, bin, ...parts]);
}
