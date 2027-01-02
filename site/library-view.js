// The 3D stage of the character library: one painted person on its bones, turned by hand.
import * as THREE from "./vendor/three/three.bundle.min.js";
import { paint, ink, rounded, shade } from "./facet/brush.js";
import { addGestures } from "./stage-touch.js";

/** A built person as three.js knows it: bones, painted planes, their line, and the moves. */
function figure(made) {
  const group = new THREE.Group(), index = new Map(made.bones.map((b, i) => [b.name, i])), bones = made.bones.map(({ name }) => Object.assign(new THREE.Bone(), { name }));
  made.bones.forEach((b, i) => { const p = index.get(b.parent); bones[i].position.set(...b.at.map((v, k) => v - (p === undefined ? 0 : made.bones[p].at[k]))); (p === undefined ? group : bones[p]).add(bones[i]); });
  group.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones, made.bones.map((b) => new THREE.Matrix4().makeTranslation(-b.at[0], -b.at[1], -b.at[2]))), round = rounded(made.meshes), open = made.open || (made.open = shade(made.meshes)), tall = tallOf(made);
  made.meshes.forEach((mesh, i) => {
    const g = new THREE.BufferGeometry(), count = mesh.positions.length / 3, joints = new Uint16Array(count * 4), shares = new Float32Array(count * 4);
    mesh.weights.forEach((own, v) => own.forEach(([bone, share], k) => { joints[v * 4 + k] = index.get(bone); shares[v * 4 + k] = share; }));
    for (const [name, array, size] of [["position", mesh.positions, 3], ["normal", mesh.normals, 3], ["round", round[i], 3], ["open", open[i], 1], ["skinIndex", joints, 4], ["skinWeight", shares, 4]]) g.setAttribute(name, new THREE.BufferAttribute(array, size));
    for (const material of [paint(mesh.colour, mesh.glow, { tall, both: mesh.both, soft: /^(skin|socket|earIn|lip|eyeWhite)/.test(mesh.label) ? 1 : 0 }), ink(mesh.colour)]) {
      const one = new THREE.SkinnedMesh(g, material);
      group.add(one); one.bind(skeleton, new THREE.Matrix4()); one.frustumCulled = false;
    }
  });
  const track = (t, times) => (t.path === "rotation" ? new THREE.QuaternionKeyframeTrack(`${t.bone}.quaternion`, times, t.values) : new THREE.VectorKeyframeTrack(`${t.bone}.position`, times, t.values));
  const clips = Object.fromEntries(made.moves.map((m) => [m.name, new THREE.AnimationClip(m.name, -1, m.tracks.map((t) => track(t, m.times)))]));
  return { group, clips };
}

function stage(canvas, width, height) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  if (width) renderer.setSize(width, height, false);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(22, 1, 0.05, 60);
  return { renderer, scene, camera };
}
const aim = ({ camera }, aspect, tall, pitch = 0.08, zoom = 1) => {
  camera.aspect = aspect;
  const high = tall * 1.18, far = (Math.max(high, (tall * 0.8) / aspect) / 2 / Math.tan((camera.fov * Math.PI) / 360) + 0.2) / zoom;
  camera.position.set(0, tall * 0.5 + Math.sin(pitch) * far, Math.cos(pitch) * far); camera.lookAt(0, tall * 0.5, 0); camera.updateProjectionMatrix();
};
const tallOf = (made) => { let high = 0; for (let i = 1; i < made.mesh.positions.length; i += 3) high = Math.max(high, made.mesh.positions[i]); return high; };

/** setup(scene): what else belongs on the stage, such as lamps; ended(name): a move that is done once is over, he stands again. */
export function createView(canvas, { setup, ended, rest = "idle" } = {}) {
  const s = stage(canvas), pivot = new THREE.Group(), at = { yaw: 0.45, pitch: 0.08, zoom: 1, tall: 1.8, move: rest, to: null };
  s.scene.add(pivot); setup?.(s.scene);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.62, 40), new THREE.MeshBasicMaterial({ color: 0x0b1718, transparent: true, opacity: 0.55 }));
  floor.rotation.x = -Math.PI / 2; s.scene.add(floor);
  let shown = null, mixer = null, then = performance.now(), frame = 0;
  canvas.addEventListener("webglcontextrestored", () => draw());
  const draw = () => { frame ||= requestAnimationFrame((now) => {
    frame = 0;
    const step = Math.min(0.1, Math.max(0, (now - then) / 1000));
    if (mixer) mixer.update(step);
    if (at.to !== null) { at.yaw += (at.to - at.yaw) * Math.min(1, step * 9); if (Math.abs(at.to - at.yaw) < 0.003) { at.yaw = at.to; at.to = null; } }
    then = now;
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300, size = s.renderer.getSize(new THREE.Vector2());
    if (size.x !== w || size.y !== h) s.renderer.setSize(w, h, false);
    pivot.rotation.y = at.yaw; aim(s, w / h, at.tall, at.pitch, at.zoom); s.renderer.render(s.scene, s.camera);
    if (mixer && canvas.clientWidth && !document.hidden) draw();
  }); };
  document.addEventListener("visibilitychange", () => { then = performance.now(); draw(); });
  new ResizeObserver(draw).observe(canvas);
  const turnBy = (x, y) => { at.to = null; at.yaw += x; at.pitch = Math.max(-0.3, Math.min(1, at.pitch + y)); draw(); }, zoomBy = (k) => { at.zoom = Math.max(0.7, Math.min(3.5, at.zoom * k)); draw(); };
  addGestures(canvas, { turnBy, zoomBy, home: () => { at.zoom = 1; draw(); }, tap: () => {} });
  canvas.addEventListener("keydown", (e) => {
    const move = { ArrowLeft: () => turnBy(-0.2, 0), ArrowRight: () => turnBy(0.2, 0), ArrowUp: () => turnBy(0, 0.1), ArrowDown: () => turnBy(0, -0.1), "+": () => zoomBy(1.15), "-": () => zoomBy(1 / 1.15) }[e.key];
    if (move) { e.preventDefault(); move(); }
  });
  const play = (name) => { at.move = name; if (!mixer) return; mixer.stopAllAction(); const act = mixer.clipAction(shown.clips[name] || shown.clips[rest]).reset(), once = !!shown.once?.includes(name); act.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); act.clampWhenFinished = once; act.play(); then = performance.now(); draw(); };
  return {
    play,
    /** Turns him the shortest way to an angle: 0 the front, a quarter his left side. */
    turnTo(yaw) { const full = Math.PI * 2, way = ((((yaw - at.yaw) % full) + full * 1.5) % full) - Math.PI; at.to = at.yaw + way; draw(); },
    /** made: a built person, or one that is ready: { group, clips, tall, once: names of the moves that are done once }. */
    show(made) {
      if (shown) { pivot.remove(shown.group); shown.group.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.normalMap?.dispose(); o.material?.dispose(); o.skeleton?.dispose(); }); }
      shown = made.group ? made : figure(made); at.tall = made.tall ?? tallOf(made); pivot.add(shown.group); mixer = new THREE.AnimationMixer(shown.group);
      mixer.addEventListener("finished", () => { const was = at.move; play(rest); ended?.(was); });
      play(at.move);
    },
  };
}

let studio = null;
/** One picture (a PNG address) of a person: turned `yaw`, in a move at `time` of its length, and as near as `zoom` says at the height `at`. */
export function pictureOf(made, { width = 300, height = 400, yaw = 0, pitch = 0.08, move = "idle", time = 0, zoom = 1, at = 0.5 } = {}) {
  studio ||= stage(document.createElement("canvas"), width, height);
  const s = studio, one = figure(made), mixer = new THREE.AnimationMixer(one.group), tall = tallOf(made), clip = one.clips[move];
  s.renderer.setSize(width, height, false); mixer.clipAction(clip).play(); mixer.update(clip.duration * time);
  one.group.rotation.y = yaw; s.scene.add(one.group); aim(s, width / height, tall, pitch, zoom);
  s.camera.position.y += tall * (at - 0.5); s.camera.updateMatrixWorld(); s.renderer.render(s.scene, s.camera);
  const picture = s.renderer.domElement.toDataURL("image/png");
  s.scene.remove(one.group); one.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); o.skeleton?.dispose(); });
  return picture;
}

/** Little pictures for the cards, one after another on a stage nobody sees. */
export function createCards(width = 180, height = 232) {
  const s = stage(document.createElement("canvas"), width, height);
  return (made) => {
    const one = figure(made), mixer = new THREE.AnimationMixer(one.group), tall = tallOf(made);
    mixer.clipAction(one.clips.idle).play(); mixer.update(0);
    one.group.rotation.y = 0.45; s.scene.add(one.group); aim(s, width / height, tall, 0.08, 1.14); s.renderer.render(s.scene, s.camera);
    const picture = s.renderer.domElement.toDataURL("image/png");
    s.scene.remove(one.group); one.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); o.skeleton?.dispose(); });
    return picture;
  };
}
