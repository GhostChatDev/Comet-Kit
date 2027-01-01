// The smooth look of the character library: one painted, sculpted person per GLB file, read into three.js with bones and moves.
import * as THREE from "./vendor/three/three.bundle.min.js";

export const fileFor = (id) => `./assets/smooth-people/${id}.glb`;
export const pictureFor = (id) => `./assets/smooth-people/${id}.webp`;
const KIND = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

/** Our people are made in Blender: their bones rest turned and their skin has a relief picture, which glb-read.js (for our own writer's files) does not know. The two halves of a GLB: what is in it, and a door to its numbers. Works in Node too (tests). */
export function readGlb(buffer) {
  const view = new DataView(buffer);
  if (buffer.byteLength < 28 || view.getUint32(0, true) !== 0x46546c67) throw new Error("This is not a GLB file.");
  const long = view.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, long))), from = 28 + long;
  const bytes = (i) => { const v = json.bufferViews[i]; return new Uint8Array(buffer, from + (v.byteOffset || 0), v.byteLength); };
  const numbers = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], at = from + (v.byteOffset || 0) + (a.byteOffset || 0);
    return new KIND[a.componentType](buffer, at, a.count * WIDE[a.type]);
  };
  return { json, bytes, numbers };
}

async function picture({ json, bytes }, index, colour) {
  const image = json.images[json.textures[index].source], bitmap = await createImageBitmap(new Blob([bytes(image.bufferView)], { type: image.mimeType }));
  const t = new THREE.Texture(bitmap);
  t.flipY = false; t.anisotropy = 4; t.needsUpdate = true;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A studio: soft light all round, a warm lamp in front, a cool one behind. The low-poly look paints its own light and does not see them. */
export function lamps(scene) {
  const lamp = (colour, power, ...at) => { const l = new THREE.DirectionalLight(colour, power); l.position.set(...at); scene.add(l); };
  scene.add(new THREE.HemisphereLight(0xdfeaf2, 0x6a5c50, 2.1)); lamp(0xfff0dc, 2.9, -1.6, 2.6, 2.4); lamp(0xbcd4ff, 1.1, 2.2, 1.8, -1.6);
}

/** A GLB buffer -> { group, clips, tall, report } as the stage shows it. */
export async function personFrom(buffer) {
  const glb = readGlb(buffer), { json, numbers } = glb, skin = json.skins[0], joints = new Set(skin.joints);
  const nodes = json.nodes.map((n, i) => {
    const o = joints.has(i) ? new THREE.Bone() : new THREE.Group();
    o.name = `n${i}`;
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    return o;
  });
  json.nodes.forEach((n, i) => (n.children || []).forEach((c) => nodes[i].add(nodes[c])));
  const group = new THREE.Group();
  json.scenes[json.scene || 0].nodes.forEach((i) => group.add(nodes[i]));
  const back = numbers(skin.inverseBindMatrices), skeleton = new THREE.Skeleton(skin.joints.map((i) => nodes[i]), skin.joints.map((_, k) => new THREE.Matrix4().fromArray(back, k * 16)));
  let triangles = 0, tall = 0;
  for (const part of json.meshes[json.nodes.find((n) => n.mesh !== undefined).mesh].primitives) {
    const g = new THREE.BufferGeometry(), a = part.attributes, look = json.materials[part.material], pbr = look.pbrMetallicRoughness || {};
    for (const [name, key, wide, whole] of [["position", "POSITION", 3], ["normal", "NORMAL", 3], ["uv", "TEXCOORD_0", 2], ["skinIndex", "JOINTS_0", 4], ["skinWeight", "WEIGHTS_0", 4, true]]) {
      const data = numbers(a[key]);
      g.setAttribute(name, new THREE.BufferAttribute(data, wide, Boolean(whole && !(data instanceof Float32Array))));
    }
    g.setIndex(new THREE.BufferAttribute(numbers(part.indices), 1));
    const [map, normalMap] = await Promise.all([picture(glb, pbr.baseColorTexture.index, true), look.normalTexture ? picture(glb, look.normalTexture.index, false) : null]);
    const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ map, normalMap, metalness: pbr.metallicFactor ?? 1, roughness: pbr.roughnessFactor ?? 1, side: look.doubleSided ? THREE.DoubleSide : THREE.FrontSide }));
    mesh.frustumCulled = false; group.add(mesh); group.updateMatrixWorld(true); mesh.bind(skeleton, new THREE.Matrix4());
    triangles += g.index.count / 3; g.computeBoundingBox(); tall = Math.max(tall, g.boundingBox.max.y);
  }
  const clips = Object.fromEntries(json.animations.map((move) => [move.name, new THREE.AnimationClip(move.name, -1, move.channels.map((c) => {
    const s = move.samplers[c.sampler], name = `n${c.target.node}`, turn = c.target.path === "rotation", Track = turn ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack;
    return new Track(`${name}.${{ rotation: "quaternion", translation: "position", scale: "scale" }[c.target.path]}`, numbers(s.input), numbers(s.output), s.interpolation === "STEP" ? THREE.InterpolateDiscrete : THREE.InterpolateLinear);
  }))]));
  return { group, clips, tall, report: { triangles, bones: skin.joints.length, moves: Object.keys(clips) } };
}
