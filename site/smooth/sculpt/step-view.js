// The 3D stage of the four steps: solids, clay, clay with its net, or the painted model, which can move.
import * as THREE from "../../vendor/three/three.bundle.min.js";
import { addGestures } from "../../stage-touch.js";

/** `clay`: only what is cut out of the picture counts, not its colours. */
const picture = (map, colour, clay = false) => {
  const { w, h, rgba, rgb } = map, data = rgba ? new Uint8Array(rgba) : new Uint8Array(w * h * 4);
  if (clay) for (let i = 0; i < data.length; i += 4) data.fill(255, i, i + 3);
  if (!rgba) for (let i = 0; i < w * h; i += 1) data.set([rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2], 255], i * 4);
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  Object.assign(t, { colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4, needsUpdate: true });
  return t;
};

/** One mesh of a step as geometry and material. mode: full, colour, normal or rough. */
function solid(mesh, mode, sky) {
  const g = new THREE.BufferGeometry(), count = mesh.positions.length / 3;
  g.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(mesh.normals), 3));
  if (mesh.uv) g.setAttribute("uv", new THREE.BufferAttribute(mesh.uv, 2));
  const four = mesh.tangents?.length === count * 4;
  if (four) g.setAttribute("tangent", new THREE.BufferAttribute(new Float32Array(mesh.tangents), 4));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(mesh.indices), 1));
  const tone = new THREE.Color().setRGB(...(mesh.colour || [205, 200, 192]).map((v) => v / 255), THREE.SRGBColorSpace);
  const cut = { alphaTest: mesh.alphaTest && mesh.map?.rgba ? mesh.alphaTest : 0, side: mesh.alphaTest ? THREE.DoubleSide : THREE.FrontSide };
  if (mode !== "full") {
    const shown = { colour: mesh.map, normal: mesh.normalMap, rough: mesh.roughMap }[mode];
    return [g, new THREE.MeshBasicMaterial({ color: shown ? 0xffffff : mode === "colour" ? tone : 0x8080ff, map: shown ? picture(shown, true) : null, ...(mode === "colour" ? cut : { side: cut.side }), toneMapped: false })];
  }
  const cloth = mesh.kind === "wear" || mesh.kind === "cloth", skin = mesh.kind === "skin" || mesh.kind === "hands";
  return [g, new THREE.MeshPhysicalMaterial({
    color: mesh.painted && mesh.map ? 0xffffff : tone, map: mesh.map && (mesh.painted || cut.alphaTest) ? picture(mesh.map, true, !mesh.painted) : null, roughness: mesh.roughMap ? 1 : mesh.rough ?? (mesh.painted ? 0.7 : 0.88), metalness: mesh.metal && mesh.roughMap ? 1 : 0,
    ...(mesh.roughMap ? ((map) => ({ roughnessMap: map, ...(mesh.metal ? { metalnessMap: map, envMap: sky, envMapIntensity: 0.9 } : {}) }))(picture(mesh.roughMap)) : {}), normalMap: mesh.normalMap ? picture(mesh.normalMap) : null, normalScale: new THREE.Vector2(1, four ? 1 : -1), flatShading: mesh.kind === "block", ...cut,
    // Cloth catches light in its fuzz, skin glows a little at its edges: both without any picture.
    ...(mesh.painted && cloth && !mesh.metal ? { sheen: 0.55, sheenRoughness: 0.55, sheenColor: tone.clone().lerp(new THREE.Color(0xffffff), 0.4) } : {}), ...(mesh.painted && skin ? { sheen: 0.35, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xff9a78) } : {}),
  })];
}

export function createStepView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  Object.assign(renderer, { outputColorSpace: THREE.SRGBColorSpace, toneMapping: THREE.AgXToneMapping, toneMappingExposure: 1.35 });
  Object.assign(renderer.shadowMap, { enabled: true, type: THREE.VSMShadowMap });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.05, 40), pivot = new THREE.Group();
  const lamp = (colour, power, at) => { const l = new THREE.DirectionalLight(colour, power); l.position.set(...at); scene.add(l); return l; };
  scene.add(pivot, new THREE.HemisphereLight("#a9c4dc", "#6a5442", 0.55));
  const sun = lamp("#ffdcb4", 3.4, [-2.3, 2.9, 2.7]);
  lamp("#bfe0ff", 3.2, [2.2, 2.6, -3]);
  lamp("#a6c8ff", 0.45, [3.2, 1.4, 2.2]);
  sun.castShadow = true;
  Object.assign(sun.shadow, { bias: -0.0004, normalBias: 0.015, radius: 5, blurSamples: 14 });
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 2.2, bottom: -0.4, near: 0.5, far: 9 });
  // Metal needs something to mirror: a plain room, light above and warm below, with two bright windows.
  const room = new THREE.Scene(), wall = (colour, power, size, at) => { const w = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide })); w.position.set(...at); room.add(w); };
  room.background = new THREE.Color("#5b7478"); wall("#dcecf2", 1.3, [20, 0.1, 20], [0, 8, 0]); wall("#6b5a4a", 0.7, [20, 0.1, 20], [0, -8, 0]); wall("#fff4e2", 5, [4, 6, 0.1], [-6, 3, 8]); wall("#bcdcff", 3, [0.1, 6, 3], [9, 2, -3]);
  const maker = new THREE.PMREMGenerator(renderer), sky = maker.fromScene(room, 0.03).texture;
  maker.dispose();
  Object.assign(scene, { environment: sky, environmentIntensity: 0.42 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), new THREE.ShadowMaterial({ opacity: 0.28 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const at = { yaw: 0.42, pitch: 0.06, zoom: 1, face: false, tall: 1.7, chin: 1.45 };
  let mixer = null, clips = {}, frame = 0, then = 0;

  function render() {
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300, size = renderer.getSize(new THREE.Vector2());
    if (size.x !== w || size.y !== h) renderer.setSize(w, h, false);
    const high = at.face ? at.tall * 0.26 : at.tall * 1.12, mid = at.face ? at.tall * 0.905 : at.tall * 0.5, wide = at.face ? high : at.tall * 0.62;
    camera.aspect = w / h;
    const far = (Math.max(high, wide / camera.aspect) / 2 / Math.tan((camera.fov * Math.PI) / 360) + 0.15) / at.zoom;
    camera.position.set(0, mid + Math.sin(at.pitch) * far, Math.cos(at.pitch) * far); camera.lookAt(0, mid, 0); camera.updateProjectionMatrix();
    pivot.rotation.y = at.yaw;
    renderer.render(scene, camera);
  }
  const draw = () => { frame ||= requestAnimationFrame((now) => {
    frame = 0;
    if (mixer) { mixer.update(Math.min(0.1, (now - then) / 1000)); then = now; }
    render();
    if (mixer && canvas.clientWidth && !document.hidden) draw(); // nothing moves while nobody can see it
  }); };
  document.addEventListener("visibilitychange", () => { then = performance.now(); draw(); });
  new ResizeObserver(draw).observe(canvas);
  const turnBy = (x, y) => { at.yaw += x; at.pitch = Math.max(-0.35, Math.min(1.1, at.pitch + y)); draw(); }, zoomBy = (k) => { at.zoom = Math.max(0.7, Math.min(4, at.zoom * k)); draw(); };
  addGestures(canvas, { turnBy, zoomBy, home: () => { at.zoom = 1; draw(); }, tap: () => {} });
  canvas.addEventListener("keydown", (e) => {
    const move = { ArrowLeft: () => turnBy(-0.2, 0), ArrowRight: () => turnBy(0.2, 0), ArrowUp: () => turnBy(0, 0.1), ArrowDown: () => turnBy(0, -0.1), "+": () => zoomBy(1.15), "-": () => zoomBy(1 / 1.15) }[e.key];
    if (move) { e.preventDefault(); move(); }
  });

  function clear() {
    mixer = null; clips = {};
    pivot.traverse((o) => { o.geometry?.dispose(); if (o.material) { for (const k of ["map", "normalMap", "roughnessMap"]) o.material[k]?.dispose(); o.material.dispose(); } o.skeleton?.dispose(); });
    pivot.clear();
  }
  /** Bones as three knows them, resting where the meshes were made. */
  function skeletonOf(rig) {
    const bones = rig.bones.map(({ name }) => Object.assign(new THREE.Bone(), { name })), index = new Map(rig.bones.map((b, i) => [b.name, i]));
    rig.bones.forEach((b, i) => { const p = index.get(b.parent); bones[i].position.set(...b.at.map((v, k) => v - (p === undefined ? 0 : rig.bones[p].at[k]))); (p === undefined ? pivot : bones[p]).add(bones[i]); });
    pivot.updateMatrixWorld(true);
    return new THREE.Skeleton(bones, rig.bones.map((b) => new THREE.Matrix4().makeTranslation(-b.at[0], -b.at[1], -b.at[2])));
  }
  return {
    show({ meshes, lines = [], rig = null, tall, mode = "full" }) {
      const move = mixer?.now;
      clear();
      if (tall) at.tall = tall;
      pivot.rotation.y = 0;
      const skeleton = rig && skeletonOf(rig);
      meshes.forEach((mesh, i) => {
        const [g, m] = solid(mesh, mode, sky), one = rig ? new THREE.SkinnedMesh(g, m) : new THREE.Mesh(g, m);
        if (rig) {
          g.setAttribute("skinIndex", new THREE.BufferAttribute(rig.skins[i].joints, 4));
          g.setAttribute("skinWeight", new THREE.BufferAttribute(rig.skins[i].shares, 4));
          one.bind(skeleton, new THREE.Matrix4()); one.frustumCulled = false; one.normalizeSkinWeights();
        }
        one.castShadow = one.receiveShadow = mode === "full" && mesh.kind !== "lash";
        if (lines.length) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
        pivot.add(one);
      });
      for (const l of lines) {
        const g = new THREE.BufferGeometry(), out = new Float32Array(l.positions).map((v, i) => v + l.normals[i] * 0.0006);
        g.setAttribute("position", new THREE.BufferAttribute(out, 3)); g.setIndex(new THREE.BufferAttribute(l.indices, 1));
        pivot.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x0b3a3e, transparent: true, opacity: 0.75 })));
      }
      if (rig) {
        mixer = new THREE.AnimationMixer(pivot);
        for (const { name, times, tracks } of rig.moves) clips[name] = new THREE.AnimationClip(name, -1, tracks.map((t) => (t.path === "rotation" ? new THREE.QuaternionKeyframeTrack(`${t.bone}.quaternion`, times, t.values) : new THREE.VectorKeyframeTrack(`${t.bone}.position`, times, t.values))));
        this.play(move || "idle");
      }
      draw();
    },
    play(name) {
      if (!mixer || !clips[name]) return;
      mixer.stopAllAction(); mixer.clipAction(clips[name]).play(); mixer.now = name; then = performance.now();
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) { mixer.update(0.3); mixer.timeScale = 0; }
      draw();
    },
    face(on) { at.face = on; at.zoom = 1; draw(); },
    draw, state: at,
  };
}
