// The character as one GLB: skin, moves, and on the meshes that have them uv, tangents, a
// normal picture and a colour picture. Other meshes keep a colour for each point.
import { png } from './png.js';

const FLOAT = 5126, U8 = 5121, U16 = 5123;

function store() {
  const parts = [], views = [], accessors = [];
  let long = 0;
  const view = (bytes, target) => {
    views.push({ buffer: 0, byteOffset: long, byteLength: bytes.length, ...(target ? { target } : {}) });
    parts.push(bytes);
    long += bytes.length;
    if (long % 4) { parts.push(new Uint8Array(4 - (long % 4))); long += 4 - (long % 4); }
    return views.length - 1;
  };
  const add = (array, type, componentType, count, extra = {}, target) => {
    accessors.push({ bufferView: view(new Uint8Array(array.buffer, array.byteOffset, array.byteLength), target), componentType, count, type, ...extra });
    return accessors.length - 1;
  };
  return { view, add, views, accessors, parts, length: () => long };
}

const range = (a, width) => {
  const min = Array(width).fill(Infinity), max = Array(width).fill(-Infinity);
  for (let i = 0; i < a.length; i++) { min[i % width] = Math.min(min[i % width], a[i]); max[i % width] = Math.max(max[i % width], a[i]); }
  return { min, max };
};

// Four weights as bytes that add to exactly 255.
function weightBytes(weights) {
  const out = new Uint8Array(weights.length);
  for (let v = 0; v < weights.length; v += 4) {
    const all = weights[v] + weights[v + 1] + weights[v + 2] + weights[v + 3] || 1;
    let top = 0, sum = 0;
    for (let k = 0; k < 4; k++) {
      sum += out[v + k] = Math.round((weights[v + k] / all) * 255);
      if (weights[v + k] > weights[v + top]) top = k;
    }
    out[v + top] += 255 - sum;
  }
  return out;
}

function primitive(s, mesh) {
  const count = mesh.positions.length / 3, positions = Float32Array.from(mesh.positions);
  const attributes = {
    POSITION: s.add(positions, 'VEC3', FLOAT, count, range(positions, 3), 34962),
    NORMAL: s.add(Float32Array.from(mesh.normals), 'VEC3', FLOAT, count, {}, 34962),
  };
  if (mesh.material.textured) {
    attributes.TANGENT = s.add(Float32Array.from(mesh.tangents), 'VEC4', FLOAT, count, {}, 34962);
    attributes.TEXCOORD_0 = s.add(Uint16Array.from(mesh.uv, (v) => Math.round(v * 65535)), 'VEC2', U16, count, { normalized: true }, 34962);
  } else if (mesh.picture) {
    attributes.TEXCOORD_0 = s.add(Uint16Array.from(mesh.uv, (v) => Math.round(v * 65535)), 'VEC2', U16, count, { normalized: true }, 34962);
  } else {
    const colours = new Uint16Array(count * 4).fill(65535);
    for (let v = 0; v < count; v++) for (let k = 0; k < 3; k++) colours[v * 4 + k] = Math.round(Math.min(1, Math.max(0, mesh.colours[v * 3 + k])) * 65535);
    attributes.COLOR_0 = s.add(colours, 'VEC4', U16, count, { normalized: true }, 34962);
  }
  if (mesh.joints) {
    attributes.JOINTS_0 = s.add(Uint8Array.from(mesh.joints), 'VEC4', U8, count, {}, 34962);
    attributes.WEIGHTS_0 = s.add(weightBytes(mesh.weights), 'VEC4', U8, count, { normalized: true }, 34962);
  }
  const short = count < 65535;
  return { attributes, indices: s.add((short ? Uint16Array : Uint32Array).from(mesh.indices), 'SCALAR', short ? U16 : 5125, mesh.indices.length, {}, 34963) };
}

function material({ textured, roughness, metallic }, look) {
  const pbr = { metallicFactor: metallic, roughnessFactor: roughness };
  if (textured) pbr.baseColorTexture = { index: 1 };
  return {
    name: `${look}${textured ? ' with pictures' : ''} ${roughness} ${metallic}`,
    pbrMetallicRoughness: pbr, ...(textured ? { normalTexture: { index: 0 } } : {}), ...(look === 'glow' ? { emissiveFactor: [1, 1, 1] } : {}),
  };
}

function skeleton(s, bones) {
  const index = new Map(bones.map((b, i) => [b.name, i]));
  const nodes = bones.map((b) => {
    const parent = bones[index.get(b.parent)];
    const children = bones.flatMap((c, i) => (c.parent === b.name ? [i] : []));
    return { name: b.name, translation: b.at.map((v, k) => v - (parent ? parent.at[k] : 0)), ...(children.length ? { children } : {}) };
  });
  const matrices = new Float32Array(bones.length * 16);
  bones.forEach((b, i) => matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -b.at[0], -b.at[1], -b.at[2], 1], i * 16));
  const roots = bones.flatMap((b, i) => (index.has(b.parent) ? [] : [i]));
  return { nodes, roots, index, skin: { inverseBindMatrices: s.add(matrices, 'MAT4', FLOAT, bones.length), joints: bones.map((_, i) => i) } };
}

// made: what bake() gave. moves: [{ name, times, tracks: [{ bone, path, values }] }].
export async function toGlb(made, bones, { moves = [], name = 'character' } = {}) {
  const s = store(), materials = [], seen = new Map();
  const own = made.meshes.filter((m) => m.picture);
  const primitives = made.meshes.map((mesh) => {
    const wanted = material(mesh.material, mesh.look);
    // A mesh with a picture of its own (the eyes) follows the two shared ones.
    if (mesh.picture) {
      wanted.pbrMetallicRoughness.baseColorTexture = { index: (made.size ? 2 : 0) + own.indexOf(mesh) };
      wanted.name += ` ${mesh.name}`;
    }
    if (!seen.has(wanted.name)) { seen.set(wanted.name, materials.length); materials.push(wanted); }
    return { ...primitive(s, mesh), material: seen.get(wanted.name) };
  });
  const json = { asset: { version: '2.0', generator: 'Comet Kit' }, scene: 0, meshes: [{ name, primitives }], materials };
  const body = { name, mesh: 0 };
  if (bones?.length) {
    const { nodes, roots, index, skin } = skeleton(s, bones);
    json.skins = [skin];
    json.nodes = [...nodes, { ...body, skin: 0 }, { name: `${name} root`, children: [...roots, nodes.length] }];
    if (moves.length) json.animations = moves.map((move) => {
      const times = Float32Array.from(move.times);
      const input = s.add(times, 'SCALAR', FLOAT, times.length, range(times, 1));
      const samplers = move.tracks.map((t) => ({ input, output: s.add(Float32Array.from(t.values), t.path === 'rotation' ? 'VEC4' : 'VEC3', FLOAT, times.length) }));
      return { name: move.name, samplers, channels: move.tracks.map((t, i) => ({ sampler: i, target: { node: index.get(t.bone), path: t.path } })) };
    });
  } else json.nodes = [body];
  json.scenes = [{ nodes: [json.nodes.length - 1] }];
  const pictures = [...(made.size ? [made.normal, made.colour].map((rgb) => ({ rgb, size: made.size })) : []), ...own.map((m) => m.picture)];
  if (pictures.length) {
    json.images = [];
    for (const { rgb, size } of pictures) json.images.push({ mimeType: 'image/png', bufferView: s.view(await png(rgb, size, size)) });
    json.samplers = [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }];
    json.textures = pictures.map((_, source) => ({ source, sampler: 0 }));
  }
  Object.assign(json, { accessors: s.accessors, bufferViews: s.views, buffers: [{ byteLength: s.length() }] });
  let text = new TextEncoder().encode(JSON.stringify(json));
  if (text.length % 4) text = Uint8Array.from([...text, ...Array(4 - (text.length % 4)).fill(32)]);
  const out = new Uint8Array(28 + text.length + s.length()), view = new DataView(out.buffer);
  [0x46546c67, 2, out.length, text.length, 0x4e4f534a].forEach((v, i) => view.setUint32(i * 4, v, true));
  out.set(text, 20);
  view.setUint32(20 + text.length, s.length(), true);
  view.setUint32(24 + text.length, 0x004e4942, true);
  s.parts.reduce((at, p) => { out.set(p, at); return at + p.length; }, 28 + text.length);
  return out;
}
