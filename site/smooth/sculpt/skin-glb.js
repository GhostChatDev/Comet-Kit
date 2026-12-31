// The person as one plain GLB: every mesh with its colour, normal and roughness pictures, cut
// out or see-through where its picture has alpha; with bones, weights and moves when they are given.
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

/** Bone numbers and shares as bytes; the four shares add up to exactly 255. */
function bound(list, index, add) {
  const joints = new Uint8Array(list.length * 4), shares = new Uint8Array(list.length * 4);
  list.forEach((own, v) => {
    let left = 255;
    own.slice(0, 4).forEach(([bone, share], k) => { const n = Math.min(left, Math.round(share * 255)); joints[v * 4 + k] = index.get(bone); shares[v * 4 + k] = n; left -= n; });
    shares[v * 4] += left;
  });
  return { JOINTS_0: add(joints, "VEC4", list.length, 5121, {}), WEIGHTS_0: add(shares, "VEC4", list.length, 5121, { normalized: true }) };
}

const linear = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };

/** `rig`: { bones: [{ name, parent, at }], weights: (mesh) => [[[bone, share], ...], ...], moves }. */
export async function personGlb(meshes, name = "person", rig = null) {
  const index = new Map(rig?.bones.map((b, i) => [b.name, i]));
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
    if (rig) Object.assign(attributes, bound(rig.weights(mesh), index, (a, type, c, kind, more) => add(a, type, c, more, kind)));
    const colour = mesh.map ? [1, 1, 1] : (mesh.colour || [180, 180, 180]).map(linear);
    const pbr = { baseColorFactor: [...colour, 1], metallicFactor: mesh.metal ? 1 : 0, roughnessFactor: mesh.roughMap ? 1 : mesh.rough ?? 0.65 };
    const material = { name: mesh.label || `${mesh.kind || mesh.name || "part"} ${materials.length}`, pbrMetallicRoughness: pbr };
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
    asset: { version: "2.0", generator: "Comet Kit", copyright: "Made with Comet Kit, copyright (c) 2026 GhostChat. What you make with it is yours, also to sell." }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name, mesh: 0 }],
    meshes: [{ name, primitives }], materials, accessors, bufferViews: views, buffers: [{ byteLength: long }],
    ...(images.length ? { images, textures: images.map((_, source) => ({ source, sampler: 0 })), samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }] } : {}),
  };
  if (rig) {
    json.nodes = [{ name, mesh: 0, skin: 0 }, ...rig.bones.map((b) => {
      const up = rig.bones[index.get(b.parent)], children = rig.bones.flatMap((c, i) => (c.parent === b.name ? [i + 1] : []));
      return { name: b.name, translation: b.at.map((v, k) => v - (up ? up.at[k] : 0)), ...(children.length ? { children } : {}) };
    })];
    json.scenes = [{ nodes: [0, 1] }];
    const back = new Float32Array(rig.bones.length * 16);
    rig.bones.forEach((b, i) => back.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -b.at[0], -b.at[1], -b.at[2], 1], i * 16));
    json.skins = [{ inverseBindMatrices: add(back, "MAT4", rig.bones.length, {}, FLOAT, 0), joints: rig.bones.map((_, i) => i + 1), skeleton: 1 }];
    if (rig.moves?.length) json.animations = rig.moves.map((move) => {
      const times = Float32Array.from(move.times), input = add(times, "SCALAR", times.length, { min: [0], max: [times[times.length - 1]] }, FLOAT, 0);
      const samplers = move.tracks.map((t) => ({ input, output: add(Float32Array.from(t.values), t.path === "rotation" ? "VEC4" : "VEC3", times.length, {}, FLOAT, 0) }));
      return { name: move.name, samplers, channels: move.tracks.map((t, i) => ({ sampler: i, target: { node: index.get(t.bone) + 1, path: t.path } })) };
    });
    json.buffers = [{ byteLength: long }];
  }
  let text = new TextEncoder().encode(JSON.stringify(json));
  if (text.length % 4) text = join([text, new Uint8Array(4 - (text.length % 4)).fill(32)]);
  const head = new Uint8Array(20), at = new DataView(head.buffer);
  [0x46546c67, 2, 28 + text.length + long, text.length, 0x4e4f534a].forEach((v, i) => at.setUint32(i * 4, v, true));
  const bin = new Uint8Array(8), bv = new DataView(bin.buffer);
  bv.setUint32(0, long, true);
  bv.setUint32(4, 0x004e4942, true);
  return join([head, text, bin, ...parts]);
}
