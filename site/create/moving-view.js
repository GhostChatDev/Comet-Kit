// Shows a finished GLB with bones, pictures, faces and moves: what is seen is the very file that is downloaded.
import * as THREE from "../vendor/three/three.bundle.min.js";
import { addGestures } from "../stage-touch.js";
import { factsOf } from "./moving-facts.js";
import { readMoving } from "./moving-file.js";

const PICTURES = new Map([[9728, THREE.NearestFilter], [9984, THREE.NearestFilter]]);
/** A GLB as three.js knows it: { group, clips, tall }. */
export async function figure(glb) {
  const file = readMoving(glb), { json, read, bytesOf } = file, kept = new Map();
  const picture = async (at, colour) => {
    if (!at) return null;
    const key = `${at.index} ${colour}`;
    if (!kept.has(key)) kept.set(key, (async () => {
      const { source, sampler } = json.textures[at.index], one = json.images[source], how = json.samplers?.[sampler] ?? {};
      const bitmap = await createImageBitmap(new Blob([bytesOf(one.bufferView)], { type: one.mimeType }), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
      const t = Object.assign(new THREE.Texture(bitmap), { flipY: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4, magFilter: PICTURES.get(how.magFilter) ?? THREE.LinearFilter, needsUpdate: true });
      if (colour) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })());
    return kept.get(key);
  };
  const materials = await Promise.all((json.materials ?? [{}]).map(async (m) => {
    const p = m.pbrMetallicRoughness ?? {}, orm = await picture(p.metallicRoughnessTexture);
    return new THREE.MeshStandardMaterial({ color: new THREE.Color().fromArray(p.baseColorFactor ?? [1, 1, 1]), map: await picture(p.baseColorTexture, true), normalMap: await picture(m.normalTexture), roughnessMap: orm, metalnessMap: orm, roughness: p.roughnessFactor ?? 1, metalness: p.metallicFactor ?? 1,
      emissive: m.emissiveFactor ? new THREE.Color().fromArray(m.emissiveFactor) : new THREE.Color(0), side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide, alphaTest: m.alphaMode === "MASK" ? m.alphaCutoff ?? 0.5 : 0, transparent: m.alphaMode === "BLEND", depthWrite: m.alphaMode !== "BLEND" });
  }));
  const joints = new Set((json.skins ?? []).flatMap((s) => s.joints)), group = new THREE.Group(), none = new THREE.Matrix4();
  const nodes = json.nodes.map((n, i) => { const o = joints.has(i) ? new THREE.Bone() : new THREE.Group(); o.name = n.name ?? ""; if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); return o; });
  nodes.forEach((o, i) => (file.parents[i] < 0 ? group : nodes[file.parents[i]]).add(o));
  const shapes = new Map(); // the drawn pieces of a node, for the faces that change
  json.nodes.forEach((n, i) => {
    if (n.mesh === undefined) return;
    const mesh = json.meshes[n.mesh];
    shapes.set(i, mesh.primitives.map((p) => {
      const g = new THREE.BufferGeometry(), put = (name, at, wide) => { if (at !== undefined) g.setAttribute(name, new THREE.BufferAttribute(read(at), wide)); };
      put("position", p.attributes.POSITION, 3); put("normal", p.attributes.NORMAL, 3); put("uv", p.attributes.TEXCOORD_0, 2); put("skinIndex", p.attributes.JOINTS_0, 4); put("skinWeight", p.attributes.WEIGHTS_0, 4);
      if (p.indices !== undefined) g.setIndex(new THREE.BufferAttribute(read(p.indices), 1));
      if (p.attributes.NORMAL === undefined) g.computeVertexNormals();
      if (p.targets) { g.morphTargetsRelative = true; g.morphAttributes.position = p.targets.map((t) => new THREE.BufferAttribute(read(t.POSITION), 3)); }
      const own = new (n.skin === undefined ? THREE.Mesh : THREE.SkinnedMesh)(g, materials[p.material ?? 0]);
      if (p.targets) { own.updateMorphTargets(); own.morphTargetInfluences = [...(mesh.weights ?? p.targets.map(() => 0))]; }
      own.frustumCulled = false; nodes[i].add(own);
      return own;
    }));
  });
  group.updateMatrixWorld(true);
  const skeletons = (json.skins ?? []).map((s) => { const undo = read(s.inverseBindMatrices); return new THREE.Skeleton(s.joints.map((j) => nodes[j]), s.joints.map((_, k) => new THREE.Matrix4().fromArray(undo, k * 16))); });
  json.nodes.forEach((n, i) => { if (n.skin !== undefined) for (const one of shapes.get(i)) one.bind(skeletons[n.skin], none); });
  const track = ({ node, path, times, values }) => (path === "weights" ? shapes.get(node).map((one) => new THREE.NumberKeyframeTrack(`${one.uuid}.morphTargetInfluences`, times, values))
    : [path === "rotation" ? new THREE.QuaternionKeyframeTrack(`${nodes[node].uuid}.quaternion`, times, values) : new THREE.VectorKeyframeTrack(`${nodes[node].uuid}.position`, times, values)]);
  const clips = Object.fromEntries(file.moves.map((m) => [m.name, new THREE.AnimationClip(m.name, m.seconds, m.channels.flatMap(track))]));
  const { exact: tall, wide } = factsOf(glb);
  return { group, clips, tall, wide };
}
function away({ group }) { group.traverse((o) => { o.geometry?.dispose(); if (o.material) { for (const k of ["map", "normalMap", "roughnessMap"]) o.material[k]?.dispose(); o.material.dispose(); } o.skeleton?.dispose(); }); }

function stageOf(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(22, 1, 0.05, 80), sun = new THREE.DirectionalLight(0xfff4e4, 2.2), back = new THREE.DirectionalLight(0xbfd4ff, 0.9), pivot = new THREE.Group();
  sun.position.set(-2, 3.5, 3); back.position.set(2, 2, -3);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), new THREE.MeshBasicMaterial({ color: 0x0b1718, transparent: true, opacity: 0.4 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.002;
  scene.add(pivot, floor, sun, back, new THREE.HemisphereLight(0xeef3ff, 0x8a8078, 1.4));
  return { renderer, scene, camera, pivot, floor };
}
// So far away that the figure fits from every side: `wide` is how far it reaches from its middle.
function aim({ camera, floor }, aspect, { tall, wide }, pitch, zoom) {
  camera.aspect = aspect; floor.scale.setScalar(Math.min(tall, wide * 2));
  const far = (Math.max(tall * 1.2, (wide * 2.1) / aspect) / 2 / Math.tan((camera.fov * Math.PI) / 360) + wide) / zoom;
  camera.near = far / 30; camera.far = far * 5;
  camera.position.set(0, tall * 0.52 + Math.sin(pitch) * far, Math.cos(pitch) * far); camera.lookAt(0, tall * 0.52, 0); camera.updateProjectionMatrix();
}

/** { show(glb, first), play(move) } on a canvas: turned by a finger, the mouse or the arrow keys. */
export function createView(canvas) {
  const s = stageOf(canvas), at = { yaw: 0.45, pitch: 0.08, zoom: 1 }, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let made = null, mixer = null, then = 0, frame = 0, wish = 0;
  s.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  canvas.addEventListener("webglcontextrestored", () => draw());
  const draw = () => { frame ||= requestAnimationFrame((now) => {
    frame = 0;
    if (mixer && !calm) mixer.update(Math.min(0.1, Math.max(0, (now - then) / 1000)));
    then = now;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!made || !w || !h) return;
    const size = s.renderer.getSize(new THREE.Vector2());
    if (size.x !== w || size.y !== h) s.renderer.setSize(w, h, false);
    s.pivot.rotation.y = at.yaw; aim(s, w / h, made, at.pitch, at.zoom); s.renderer.render(s.scene, s.camera);
    if (!calm && !document.hidden) draw();
  }); };
  document.addEventListener("visibilitychange", () => { then = performance.now(); draw(); });
  new ResizeObserver(draw).observe(canvas);
  const turnBy = (x, y) => { at.yaw += x; at.pitch = Math.max(-0.3, Math.min(1, at.pitch + y)); draw(); }, zoomBy = (k) => { at.zoom = Math.max(0.7, Math.min(4, at.zoom * k)); draw(); };
  addGestures(canvas, { turnBy, zoomBy, home: () => { at.zoom = 1; draw(); }, tap: () => {} });
  canvas.addEventListener("keydown", (e) => {
    const move = { ArrowLeft: () => turnBy(-0.2, 0), ArrowRight: () => turnBy(0.2, 0), ArrowUp: () => turnBy(0, 0.1), ArrowDown: () => turnBy(0, -0.1), "+": () => zoomBy(1.15), "-": () => zoomBy(1 / 1.15) }[e.key];
    if (move) { e.preventDefault(); move(); }
  });
  const play = (name) => { const clip = made?.clips[name]; if (!clip) return; const next = mixer.clipAction(clip); mixer.stopAllAction(); next.reset().play(); if (calm) mixer.update(clip.duration * 0.4); then = performance.now(); draw(); };
  return {
    play,
    async show(glb, first = "idle") {
      const mine = ++wish, next = await figure(glb);
      if (mine !== wish) return away(next);
      if (made) { mixer.stopAllAction(); s.pivot.clear(); away(made); }
      made = next; mixer = new THREE.AnimationMixer(made.group); s.pivot.add(made.group); play(first);
    },
  };
}

let still = null;
/** Pictures of one file, each [{ yaw, move, at }] with `at` from 0 to 1 of the move, as canvases of `size` dots. */
export async function picturesOf(glb, wanted, size) {
  still ??= stageOf(document.createElement("canvas")); still.renderer.setPixelRatio(1); still.renderer.setSize(size, size, false);
  const made = await figure(glb), mixer = new THREE.AnimationMixer(made.group);
  still.pivot.clear(); still.pivot.add(made.group);
  const out = wanted.map(({ yaw = 0.45, move = "idle", at = 0, zoom = 1, face = false }) => {
    const clip = made.clips[move] ?? made.clips.idle;
    mixer.stopAllAction(); mixer.clipAction(clip).reset().play(); mixer.setTime(Math.min(0.999, at) * clip.duration);
    still.pivot.rotation.y = yaw; aim(still, 1, made, 0.08, face ? 5.5 : zoom); if (face) still.camera.setViewOffset(size, size, 0, -size * 1.95, size, size); else still.camera.clearViewOffset(); still.renderer.render(still.scene, still.camera);
    const copy = Object.assign(document.createElement("canvas"), { width: size, height: size }); copy.getContext("2d").drawImage(still.renderer.domElement, 0, 0);
    return copy;
  });
  still.pivot.clear(); away(made);
  return out;
}
