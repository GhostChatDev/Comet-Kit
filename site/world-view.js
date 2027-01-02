// A painted scene or item on a 3D stage: light with shadows, a camera that stays inside the scene, and a fighter to stand in it.
import * as THREE from "./vendor/three/three.bundle.min.js";
import { readGlb, personFrom } from "./smooth-people.js";
import { asShown } from "./facet/cast-painted.js";
import { addGestures } from "./stage-touch.js";

const LIGHT = { day: { sky: "#a9cfd8", up: 0xdfeefa, down: 0x8a7a60, soft: 1.7, sun: 0xfff0d6, power: 3.4, from: [-3, 5, 4] }, evening: { sky: "#b8734f", up: 0xf2b98a, down: 0x4a3a52, soft: 1.25, sun: 0xffb46a, power: 3, from: [-5, 2.8, 3] } };

/** A GLB of painted things: one mesh may stand in many places, so it is read once and placed by its nodes. */
export async function thingsFrom(buffer) {
  const { json, bytes, numbers } = readGlb(buffer), group = new THREE.Group();
  const picture = async (at) => {
    const image = json.images[json.textures[at].source], map = new THREE.Texture(await createImageBitmap(new Blob([bytes(image.bufferView)], { type: image.mimeType })));
    return Object.assign(map, { flipY: false, colorSpace: THREE.SRGBColorSpace, anisotropy: 4, needsUpdate: true });
  };
  const paints = await Promise.all(json.materials.map(async (m) => {
    const p = m.pbrMetallicRoughness, glow = m.emissiveTexture ? { emissiveMap: await picture(m.emissiveTexture.index), emissive: new THREE.Color(1, 1, 1) } : {};
    return new THREE.MeshStandardMaterial({ map: await picture(p.baseColorTexture.index), roughness: p.roughnessFactor ?? 1, metalness: p.metallicFactor ?? 1, ...glow });
  }));
  const shapes = json.meshes.map(({ primitives: [p] }) => {
    const g = new THREE.BufferGeometry();
    for (const [name, key, wide] of [["position", "POSITION", 3], ["normal", "NORMAL", 3], ["uv", "TEXCOORD_0", 2]]) g.setAttribute(name, new THREE.BufferAttribute(numbers(p.attributes[key]), wide));
    g.setIndex(new THREE.BufferAttribute(numbers(p.indices), 1)); return [g, paints[p.material]];
  });
  for (const n of json.nodes) {
    const one = new THREE.Mesh(...shapes[n.mesh]); one.name = n.name; one.castShadow = one.receiveShadow = true;
    one.position.fromArray(n.translation || [0, 0, 0]); one.quaternion.fromArray(n.rotation || [0, 0, 0, 1]); one.scale.fromArray(n.scale || [1, 1, 1]); group.add(one);
  }
  return group;
}
const clear = (group) => group?.traverse((o) => { o.geometry?.dispose(); for (const k of ["map", "emissiveMap"]) o.material?.[k]?.dispose(); o.material?.dispose(); });

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.05, 200);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const soft = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(soft, sun, sun.target);
  const eye = { yaw: 0, pitch: 0.2, far: 5, near: [1, 20], at: new THREE.Vector3(), yaws: null, pitches: [-0.1, 1.3], home: null };
  let shown = null, size = 1, mood = "day", who = null, mixer = null, asked = 0, called = 0, frame = 0, then = 0;
  const draw = () => { frame ||= requestAnimationFrame((now) => {
    frame = 0; const step = Math.min(0.1, Math.max(0, (now - then) / 1000)), w = canvas.clientWidth || 300, h = canvas.clientHeight || 300, was = renderer.getSize(new THREE.Vector2()); then = now;
    if (was.x !== w || was.y !== h) renderer.setSize(w, h, false);
    // On a narrow screen the camera opens wider instead of going through a wall.
    camera.aspect = w / h; camera.fov = Math.min(70, 42 / Math.min(1, Math.sqrt(w / h))); camera.updateProjectionMatrix();
    camera.position.set(Math.sin(eye.yaw) * Math.cos(eye.pitch), Math.sin(eye.pitch), Math.cos(eye.yaw) * Math.cos(eye.pitch)).multiplyScalar(eye.far).add(eye.at); camera.position.y = Math.max(0.15 * size, camera.position.y); camera.lookAt(eye.at);
    if (mixer) { mixer.update(step); renderer.shadowMap.needsUpdate = true; }
    renderer.render(scene, camera); if (mixer && !document.hidden) draw();
  }); };
  const lit = () => {
    const m = { ...LIGHT[mood], ...shown?.userData.light?.[mood] }; scene.background = new THREE.Color(m.sky); soft.color.set(m.up); soft.groundColor.set(m.down); soft.intensity = m.soft; sun.color.set(m.sun); sun.intensity = m.power;
    if (shown) { const box = new THREE.Box3().setFromObject(shown), mid = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2; sun.target.position.copy(mid); sun.position.copy(mid).add(new THREE.Vector3(...m.from).normalize().multiplyScalar(r * 2.5)); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: r * 0.5, far: r * 5 }); sun.shadow.camera.updateProjectionMatrix(); }
    renderer.shadowMap.needsUpdate = true; draw();
  };
  const between = (v, [a, b]) => Math.max(a, Math.min(b, v));
  const turnBy = (x, y) => { eye.yaw -= x; if (eye.yaws) eye.yaw = between(eye.yaw, eye.yaws); eye.pitch = between(eye.pitch + y, eye.pitches); draw(); }, zoomBy = (k) => { eye.far = between(eye.far / k, eye.near); draw(); };
  const home = () => { Object.assign(eye, eye.home); draw(); };
  addGestures(canvas, { turnBy, zoomBy, home, tap: () => {} });
  canvas.addEventListener("keydown", (e) => { const go = { ArrowLeft: () => turnBy(-0.15, 0), ArrowRight: () => turnBy(0.15, 0), ArrowUp: () => turnBy(0, 0.1), ArrowDown: () => turnBy(0, -0.1), "+": () => zoomBy(1.15), "-": () => zoomBy(1 / 1.15) }[e.key]; if (go) { e.preventDefault(); go(); } });
  new ResizeObserver(draw).observe(canvas); document.addEventListener("visibilitychange", () => { then = performance.now(); draw(); });
  canvas.addEventListener("webglcontextrestored", () => lit());
  const placed = () => { if (who) { who.group.visible = Boolean(shown?.userData.stand); const s = shown?.userData.stand; if (s) { who.group.position.set(s[0], 0, s[1]); who.group.rotation.y = s[2] || 0; } } renderer.shadowMap.needsUpdate = true; draw(); };
  return {
    /** thing.view (scenes): { at: [x, y, z], yaw, pitch, far, yaws: [from, to], stand: [x, z, yaw], light?: { day, evening } (a scene's own sky and lamps) }; an item is framed by its size. */
    async show(file, thing) {
      const turn = ++asked, group = await thingsFrom(file); if (turn !== asked) return clear(group);
      if (shown) { scene.remove(shown); clear(shown); } shown = group; scene.add(group);
      const box = new THREE.Box3().setFromObject(group), r = box.getSize(new THREE.Vector3()).length() / 2, v = thing.view; size = v ? 1 : Math.min(1, r);
      eye.home = v ? { yaw: v.yaw, pitch: v.pitch, far: v.far } : { yaw: 0.6, pitch: 0.28, far: r * 3 };
      Object.assign(eye, eye.home, { at: v ? new THREE.Vector3(...v.at) : box.getCenter(new THREE.Vector3()), yaws: v?.yaws || null, pitches: v ? [0, 0.9] : [-0.3, 1.4], near: v ? [v.far * 0.35, v.far * (v.out || 1.25)] : [r * 1.4, r * 6] });
      Object.assign(group.userData, { stand: v?.stand || null, light: v?.light || null }); lit(); placed();
    },
    evening(on) { mood = on ? "evening" : "day"; lit(); },
    /** A fighter in her guard in the middle of the scene; null takes her away. */
    async fighter(file) {
      const turn = ++called;
      if (who) { scene.remove(who.group); clear(who.group); who = null; mixer = null; }
      if (file) { const reply = await fetch(file); if (!reply.ok) throw new Error(String(reply.status)); const one = asShown(await personFrom(await reply.arrayBuffer())); if (turn !== called) return clear(one.group); who = one; who.group.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); mixer = new THREE.AnimationMixer(who.group); mixer.clipAction(who.clips.guard).play(); scene.add(who.group); then = performance.now(); }
      placed();
    },
  };
}
