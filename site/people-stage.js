// The People page's 3D view: a dressed person of person-kit.js drawn with three.js, its moves, its
// mood and the camera. The person is built again on every change; pictures are kept.
import * as T from "./vendor/three/three.bundle.min.js";
import { buildPerson, lookOf } from "./person-kit.js";
import { rigOf, moveOf, floorShift } from "./person-moves.js";
import { frameLoop } from "./frame-loop.js";

const linear = ([r, g, b]) => new T.Color().setRGB(r / 255, g / 255, b / 255, T.SRGBColorSpace);

export function createStage(canvas, { still = false } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(24, 1, 0.05, 40), controls = new T.OrbitControls(camera, canvas);
  Object.assign(controls, { enablePan: false, enableDamping: !still, dampingFactor: 0.12, minDistance: 0.7, maxDistance: 9, minPolarAngle: 0.5, maxPolarAngle: 1.72 });
  // A small room of soft lamps gives skin, leather and metal something to mirror.
  const room = new T.Scene(), lamp = (colour, strength, at, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(colour).multiplyScalar(strength), side: T.DoubleSide })); m.position.set(...at); m.lookAt(0, 1, 0); room.add(m); };
  room.background = new T.Color(0x26343a);
  lamp(0xfff0dd, 6, [-4, 5, 4], 3, 3); lamp(0xcfe0ff, 2.5, [5, 3, 2], 2, 4); lamp(0xffffff, 3, [0, 7, 0], 4, 4); lamp(0xbcd2f0, 2.2, [1, 3, -6], 6, 2); lamp(0x7a6050, 1, [0, -3, 0], 9, 9);
  scene.environment = new T.PMREMGenerator(renderer).fromScene(room, 0.03).texture; scene.environmentIntensity = 0.85;
  const key = new T.DirectionalLight(0xfff3e4, 2.0), rim = new T.DirectionalLight(0xc4dcff, 1.35), fill = new T.DirectionalLight(0xf2ece6, 1.0);
  key.position.set(-2.2, 4, 3.4); key.target.position.set(0, 1, 0); rim.position.set(2.4, 2.6, -3); fill.position.set(2.5, 1, 3);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -1.3, right: 1.3, top: 1.4, bottom: -1.5, near: 1, far: 9 }); Object.assign(key.shadow, { radius: 5, bias: -0.0004, normalBias: 0.014 });
  scene.add(key, key.target, rim, fill, fill.target);
  const floor = new T.Mesh(new T.CircleGeometry(2.6, 48), new T.ShadowMaterial({ opacity: 0.42 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  // The light picture has no real shadow: a soft dark spot keeps the feet on the floor.
  const ink = Object.assign(document.createElement("canvas"), { width: 64, height: 64 }), pen = ink.getContext("2d"), fade = pen.createRadialGradient(32, 32, 2, 32, 32, 32);
  fade.addColorStop(0, "rgb(4 14 15 / 75%)"); fade.addColorStop(0.55, "rgb(4 14 15 / 38%)"); fade.addColorStop(1, "rgb(4 14 15 / 0%)"); pen.fillStyle = fade; pen.fillRect(0, 0, 64, 64);
  const spot = new T.Mesh(new T.PlaneGeometry(0.95, 0.8), new T.MeshBasicMaterial({ map: new T.CanvasTexture(ink), transparent: true, depthWrite: false }));
  spot.rotation.x = -Math.PI / 2; spot.position.y = 0.003; spot.visible = false; scene.add(spot);
  // Marks on the floor run back under a walking person.
  const marks = new T.Group(), dot = new T.MeshBasicMaterial({ color: 0x9fd8cf, transparent: true, opacity: 0.3 });
  for (let i = -5; i <= 5; i += 1) for (const x of [-0.42, 0.42]) { const m = new T.Mesh(new T.CircleGeometry(0.016, 16), dot); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.002, i * 0.4); marks.add(m); }
  scene.add(marks);

  const loader = new T.TextureLoader(), textures = new Map(), waiting = new Set();
  const texture = (file, colour) => {
    if (!textures.has(file)) {
      const job = new Promise((done) => { const t = loader.load(file, done, undefined, done); Object.assign(t, { flipY: false, colorSpace: colour ? T.SRGBColorSpace : T.NoColorSpace, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 4 }); textures.set(file, t); });
      waiting.add(job); job.then(() => waiting.delete(job));
    }
    return textures.get(file);
  };
  // Paint is kept between changes: made anew, the phone would build its programs again on every
  // step of a slider.
  const paints = new Map();
  const material = (look, m) => {
    const id = JSON.stringify([m.name, m.both, look]);
    if (!paints.has(id)) paints.set(id, paint(look, m));
    return paints.get(id);
  };
  const paint = (look, m) => {
    const o = { roughness: look.rough, metalness: look.metal, side: m.both ? T.DoubleSide : T.FrontSide };
    if (look.colour) o.map = texture(look.colour, true);
    if (look.tint) o.color = linear(look.tint);
    // These pictures count green downwards (glTF), and our meshes carry no tangents: flip it back.
    if (look.normal) Object.assign(o, { normalMap: texture(look.normal), normalScale: new T.Vector2(1, -1) });
    if (look.orm) o.roughnessMap = o.metalnessMap = texture(look.orm);
    if (look.cut) o.alphaTest = m.cut ?? look.cut;
    if (look.soft) Object.assign(o, { transparent: true, depthWrite: false });
    if (m.mat === "eyes") Object.assign(o, { clearcoat: 1, clearcoatRoughness: 0.06 });
    if (m.mat === "head" || m.mat === "arms") Object.assign(o, { sheen: 0.2, sheenRoughness: 0.5, sheenColor: new T.Color(0.4, 0.24, 0.2) });
    return new T.MeshPhysicalMaterial(o);
  };

  let group = null, person = null, built = null, move = null, faces = [], clock = 0, bones = [], frame = 0, speed = 1, shut = 0, nextBlink = 2.2, seen = null;
  const drop = () => { if (group) { scene.remove(group); group.traverse((o) => { o.geometry?.dispose(); o.skeleton?.dispose(); }); } };
  /** `light`: while a slider is being pulled, only the mood that is worn is worked out. */
  function show(kit, wish, moveName, light = false) {
    drop();
    built = buildPerson(kit, wish, light ? { morphs: Object.keys(kit.moods).filter((n) => n === wish.mood) } : {}); person = built.person; group = new T.Group(); faces = [];
    bones = built.bones.map((n) => { const b = new T.Bone(); b.name = n; return b; });
    bones.forEach((b, i) => { const p = built.parents[i]; b.position.set(...(p < 0 ? built.joints[i] : built.joints[i].map((v, k) => v - built.joints[p][k]))); (p < 0 ? group : bones[p]).add(b); });
    group.updateMatrixWorld(true);
    const skeleton = new T.Skeleton(bones);
    for (const m of built.meshes) {
      const g = new T.BufferGeometry(), put = (name, arr, n, flat) => g.setAttribute(name, new T.BufferAttribute(arr, n, flat));
      put("position", m.positions, 3); put("normal", m.normals, 3); put("uv", m.uv, 2); put("skinIndex", m.joints, 4); put("skinWeight", m.weights, 4, true);
      g.setIndex(new T.BufferAttribute(m.indices, 1));
      const names = Object.keys(m.morphs);
      if (names.length) { g.morphTargetsRelative = true; g.morphAttributes.position = names.map((n) => new T.BufferAttribute(m.morphs[n].positions, 3)); g.morphAttributes.normal = names.map((n) => new T.BufferAttribute(m.morphs[n].normals, 3)); }
      const mesh = new T.SkinnedMesh(g, material(lookOf(person, m.mat), m));
      mesh.castShadow = !["brow", "lash", "eyes"].includes(m.mat); mesh.receiveShadow = m.mat !== "eyes"; mesh.frustumCulled = false;
      if (m.mat === "brow") mesh.renderOrder = 2;
      group.add(mesh); mesh.bind(skeleton, new T.Matrix4());
      if (names.length) faces.push([mesh, names]);
    }
    scene.add(group);
    setMove(moveName);
    draw();
    return built;
  }
  function setMove(name) { move = moveOf(rigOf(built), name); if (name === "strike") clock = 0; }
  function pose(t) {
    const { frames, seconds, stride } = move, n = frames.length - 1, share = ((t % seconds) / seconds + 1) % 1, x = share * n, i = Math.floor(x), k = x - i, a = frames[i], b = frames[Math.min(n, i + 1)];
    bones.forEach((bone, j) => { bone.quaternion.set(...a.local[j]).slerp(new T.Quaternion(...b.local[j]), k); });
    spot.position.x = a.hips[0]; spot.position.z = a.hips[2];
    bones[0].position.set(...built.joints[0].map((v, c) => v + a.hips[c] + (b.hips[c] - a.hips[c]) * k));
    marks.position.z = floorShift(t, seconds, stride);
  }
  const face = () => { for (const [mesh, names] of faces) names.forEach((n, i) => { mesh.morphTargetInfluences[i] = n === "blink" ? shut : n === person.mood ? 1 - shut : 0; }); };
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight, id = `${w},${h}`;
    if (id === seen || !w || !h) return;
    seen = id; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  let drawing = false;
  function draw() { size(); if (built) { pose(clock); face(); } drawing = true; controls.update(); drawing = false; fill.position.copy(camera.position).y += 0.4; fill.target.position.copy(controls.target); renderer.render(scene, camera); }
  /** The whole figure, or the face. */
  let goal = null;
  function look(at, now = false) {
    const tall = built?.height || 1.75, y = at === "face" ? tall * 0.905 : tall * 0.5, high = at === "face" ? 0.42 : tall * 1.16, far = Math.max(high / 2, (at === "face" ? 0.4 : 0.95) / 2 / camera.aspect) / Math.tan((12 * Math.PI) / 180);
    goal = { target: new T.Vector3(0, y, at === "face" ? 0.04 : 0), far };
    if (now || still) arrive(1);
    draw();
  }
  function arrive(k) {
    if (!goal) return;
    const way = camera.position.clone().sub(controls.target).normalize(), far = camera.position.distanceTo(controls.target);
    controls.target.lerp(goal.target, k); camera.position.copy(controls.target).addScaledVector(way, far + (goal.far - far) * k);
    if (k === 1 || (controls.target.distanceTo(goal.target) < 0.001 && Math.abs(goal.far - far) < 0.002)) goal = null;
  }
  controls.addEventListener("start", () => { goal = null; });
  controls.target.set(0, 0.9, 0); camera.position.set(1.0, 1.1, 4.4);
  let last = performance.now(), watched = 0, spent = 0, light = false;
  // A slow phone gets fewer dots and no shadows, once and by itself: a smooth move matters more.
  function watch(ms) {
    if (light || ms > 400 || ++watched < 10) return;
    spent += ms;
    if (watched < 55) return;
    if (spent / 46 > 34) { light = true; renderer.setPixelRatio(1); renderer.shadowMap.enabled = false; key.castShadow = false; spot.visible = true; seen = null; }
    watched = 10; spent = 0;
  }
  function tick(now) {
    watch(now - last);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; frame += 1; clock += dt * speed; nextBlink -= dt;
    // A blink: down in 0.07 s, up in 0.12 s.
    if (nextBlink < 0) { const t = -nextBlink; shut = t < 0.07 ? t / 0.07 : t < 0.1 ? 1 : Math.max(0, 1 - (t - 0.1) / 0.12); if (t > 0.22) nextBlink = 2.4 + ((frame * 7919) % 100) / 38; }
    arrive(1 - Math.exp(-dt * 9)); draw();
  }
  const loop = frameLoop(tick), run = (on) => { if (on) last = performance.now(); loop(on); };
  if (still) controls.addEventListener("change", () => { if (!drawing) renderer.render(scene, camera); });
  new ResizeObserver(draw).observe(canvas);
  canvas.addEventListener("webglcontextrestored", draw);
  document.addEventListener("visibilitychange", () => run(!document.hidden && !still));
  run(!still);
  return {
    // Still while a file is made: on a slow device the moving picture would take all the time.
    hold: (on) => run(!on && !still && !document.hidden),
    show, setMove: (n) => { setMove(n); draw(); }, look, draw, ready: () => Promise.all([...waiting]).then(draw), turnBy: (a) => { goal = null; const p = camera.position.clone().sub(controls.target).applyAxisAngle(new T.Vector3(0, 1, 0), a); camera.position.copy(controls.target).add(p); draw(); },
    at: (seconds) => { run(false); clock = seconds; shut = 0; draw(); }, picture: () => { draw(); return canvas.toDataURL("image/png"); }, info: () => ({ frame, triangles: built?.triangles, bones: bones.length, calls: renderer.info.render.calls, light }),
  };
}
