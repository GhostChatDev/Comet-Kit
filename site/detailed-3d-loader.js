// Minimal self-contained GLB -> Three.js loader for site/detailed-3d.html.
// Parses the exact binary .glb downloaded by the user (zero CDN, no addon mismatch).
import * as THREE from "./vendor/three/three.bundle.min.js";

function readAccessor(json, binView, idx) {
  const acc = json.accessors[idx];
  const bv = json.bufferViews[acc.bufferView];
  const offset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const compCount = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type];
  const total = acc.count * compCount;
  if (acc.componentType === 5126) return new Float32Array(binView.buffer, binView.byteOffset + offset, total);
  if (acc.componentType === 5125) return new Uint32Array(binView.buffer, binView.byteOffset + offset, total);
  if (acc.componentType === 5123) return new Uint16Array(binView.buffer, binView.byteOffset + offset, total);
  throw new Error(`Unsupported accessor componentType: ${acc.componentType}`);
}

async function decodeImageTexture(json, binView, texIndex, { srgb = false } = {}) {
  if (texIndex === undefined || texIndex === null) return null;
  const texDef = json.textures[texIndex];
  const imgDef = json.images[texDef.source];
  const bv = json.bufferViews[imgDef.bufferView];
  const slice = new Uint8Array(binView.buffer, binView.byteOffset + (bv.byteOffset || 0), bv.byteLength);
  const blob = new Blob([slice], { type: imgDef.mimeType || "image/png" });
  const bitmap = await createImageBitmap(blob);
  const tex = new THREE.Texture(bitmap);
  tex.flipY = false; // glTF UV origin is top-left
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Parse a binary GLB ArrayBuffer into a Three.js Group plus metadata. */
export async function loadGlbGroup(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2) {
    throw new Error("Not a valid glTF 2.0 binary (.glb) file.");
  }
  const jsonLen = view.getUint32(12, true);
  if (view.getUint32(16, true) !== 0x4e4f534a) throw new Error("Missing JSON chunk in GLB.");
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(arrayBuffer, 20, jsonLen)));
  const binHeader = 20 + jsonLen;
  const binLen = view.getUint32(binHeader, true);
  if (view.getUint32(binHeader + 4, true) !== 0x004e4942) throw new Error("Missing BIN chunk in GLB.");
  const binView = new Uint8Array(arrayBuffer, binHeader + 8, binLen);

  // Decode embedded PNG textures once per texture index.
  const texCache = new Map();
  const createdTextures = new Set();
  const getTex = async (index, srgb) => {
    if (index === undefined || index === null) return null;
    const key = `${index}:${srgb ? 1 : 0}`;
    if (!texCache.has(key)) {
      const promise = decodeImageTexture(json, binView, index, { srgb })
        .then((texture) => { createdTextures.add(texture); return texture; });
      texCache.set(key, promise);
    }
    return texCache.get(key);
  };

  const materials = [];
  for (const m of json.materials || []) {
    const pbr = m.pbrMetallicRoughness || {};
    const [map, normalMap, ormMap] = await Promise.all([
      getTex(pbr.baseColorTexture?.index, true),
      getTex(m.normalTexture?.index, false),
      getTex(pbr.metallicRoughnessTexture?.index, false),
    ]);
    const mat = new THREE.MeshStandardMaterial({
      name: m.name || "mat",
      color: new THREE.Color().setRGB(
        pbr.baseColorFactor?.[0] ?? 1,
        pbr.baseColorFactor?.[1] ?? 1,
        pbr.baseColorFactor?.[2] ?? 1,
      ),
      map,
      normalMap,
      normalScale: new THREE.Vector2(m.normalTexture?.scale ?? 1, m.normalTexture?.scale ?? 1),
      metalness: pbr.metallicFactor ?? 0,
      roughness: pbr.roughnessFactor ?? 0.8,
      metalnessMap: ormMap,
      roughnessMap: ormMap,
      aoMap: ormMap,
      aoMapIntensity: m.occlusionTexture?.strength ?? 0.75,
    });
    if (m.emissiveFactor) {
      mat.emissive = new THREE.Color().setRGB(m.emissiveFactor[0], m.emissiveFactor[1], m.emissiveFactor[2]);
      mat.emissiveIntensity = 1.6;
    }
    materials.push(mat);
  }

  // glTF ORM packs occlusion=R, roughness=G, metalness=B, matching Three.js's
  // standard map channels. Keep the same packed texture for roughness and metalness.

  const group = new THREE.Group();
  let tris = 0, verts = 0;
  for (const node of json.nodes || []) {
    if (node.mesh === undefined) continue;
    const meshDef = json.meshes[node.mesh];
    for (const prim of meshDef.primitives || []) {
      const geo = new THREE.BufferGeometry();
      const pos = readAccessor(json, binView, prim.attributes.POSITION);
      geo.setAttribute("position", new THREE.BufferAttribute(pos.slice(), 3));
      verts += pos.length / 3;
      if (prim.attributes.NORMAL !== undefined) {
        geo.setAttribute("normal", new THREE.BufferAttribute(readAccessor(json, binView, prim.attributes.NORMAL).slice(), 3));
      } else {
        geo.computeVertexNormals();
      }
      if (prim.attributes.TEXCOORD_0 !== undefined) {
        const uv = readAccessor(json, binView, prim.attributes.TEXCOORD_0).slice();
        geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
        geo.setAttribute("uv1", new THREE.BufferAttribute(uv.slice(), 2)); // Three.js aoMap channel
      }
      if (prim.attributes.TANGENT !== undefined) {
        geo.setAttribute("tangent", new THREE.BufferAttribute(readAccessor(json, binView, prim.attributes.TANGENT).slice(), 4));
      }
      if (prim.indices !== undefined) {
        const ind = readAccessor(json, binView, prim.indices).slice();
        geo.setIndex(new THREE.BufferAttribute(ind, 1));
        tris += ind.length / 3;
      }
      const mesh = new THREE.Mesh(geo, materials[prim.material] || new THREE.MeshStandardMaterial());
      mesh.name = node.name || meshDef.name || "part";
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  return { group, materials, textures: [...texCache.values()], tris, verts, imageCount: (json.images || []).length };
}
