// Three.js preview scene for named recipe parts (local vendor copy, no CDN).
import * as THREE from "./vendor/three/three.bundle.min.js";
import { colourHex } from "./recipe-voxels.js";
import { fitApart, screenBoxes } from "./viewer-fit.mjs";
import { partGeometry, mergeGeometry } from "./part-geometry.mjs";

export { partGeometry };

// `onTap(name, event)` is called for a tap on the model (null beside it); a drag turns, never taps.
// `onRender()` is called after each new picture.
export function createViewer(canvas, { onTap, onRender } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#eef0e8");
  const camera = new THREE.PerspectiveCamera(34, 1, 0.01, 200);

  const hemi = new THREE.HemisphereLight("#ffffff", "#d6d9cc", 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#fff8ec", 2.1);
  sun.position.set(18, 34, 24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.001;
  sun.shadow.normalBias = 0.35;
  sun.shadow.camera.left = -30; sun.shadow.camera.right = 30;
  sun.shadow.camera.top = 30; sun.shadow.camera.bottom = -30;
  scene.add(sun);
  const fill = new THREE.DirectionalLight("#e8f0ff", 0.6);
  fill.position.set(-20, 14, -18);
  scene.add(fill);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(300, 300),
    new THREE.ShadowMaterial({ color: "#2b362d", opacity: 0.22 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const pivot = new THREE.Group();
  scene.add(pivot);
  const state = { parts: [], palette: {}, heightCm: 8, yaw: -0.55, pitch: 0.38, span: 20, dirty: true };

  function resize() {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      renderer.setSize(w, h, false);
    }
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    state.dirty = true;
  }

  function clearParts() {
    for (const m of [...pivot.children]) {
      m.geometry.dispose();
      m.material.dispose();
      pivot.remove(m);
    }
  }

  // `keepView` swaps the shapes without turning the model back.
  function setModel(parts, recipe, { keepView = false } = {}) {
    clearParts();
    state.posed = false;
    state.palette = recipe.palette || {};
    const named = new Map(); // one mesh, and one draw, for each part name
    // (A voxel part brings its faces with its first shape; its other shapes are only for saving.)
    for (const p of parts) if (!p.drawn || p.faces) named.set(p.name, [...(named.get(p.name) || []), p]);
    state.parts = [...named.values()].map(([first]) => ({ name: first.name, colour: first.colour, solid: first.solid }));
    const boxes = [];
    const geos = [...named.values()].map((shapes) => {
      const g = shapes.length > 1 ? mergeGeometry(THREE, shapes, state.palette) : partGeometry(THREE, shapes[0]);
      if (recipe.unit) g.scale(1 / recipe.unit, 1 / recipe.unit, 1 / recipe.unit); // block cells are finer
      g.computeBoundingBox();
      boxes.push(g.boundingBox);
      return g;
    });
    const all = new THREE.Box3();
    boxes.forEach((b) => all.union(b));
    const size = all.getSize(new THREE.Vector3());
    const centre = all.getCenter(new THREE.Vector3());
    state.span = Math.max(Math.hypot(size.x, size.z) * 0.85, size.y * 1.05, 1);
    state.midY = size.y * 0.45;
    state.centre = new THREE.Vector3(centre.x, all.min.y, centre.z); // what the shapes were moved by
    geos.forEach((g, i) => {
      const p = state.parts[i];
      if (!p || g.attributes.position.count === 0) { g.dispose(); return; }
      g.translate(-centre.x, -all.min.y, -centre.z);
      const painted = Boolean(g.getAttribute("color")); // several colours in one part
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(painted ? "#ffffff" : colourHex(p.colour, state.palette)),
        vertexColors: painted,
        roughness: recipe.unit ? 0.62 : 0.78, metalness: 0.02,
      });
      const mesh = new THREE.Mesh(g, mat);
      mesh.name = p.name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      pivot.add(mesh);
    });
    if (!keepView) {
      state.yaw = -0.55;
      state.pitch = 0.38;
    }
    resize();
  }

  function recolourPart(name, hex) {
    for (const mesh of pivot.children) {
      if (mesh.name === name) {
        mesh.material.color.set(hex);
        mesh.userData.hex = hex;
      }
    }
    for (const p of state.parts) if (p.name === name) p.colour = hex;
    state.dirty = true;
  }

  function placeCamera() {
    const s = state.span;
    const cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
    let dist = s * (window.innerWidth < 700 ? 2.45 : 2.15);
    let ty = state.midY ?? s * 0.4;
    if (state.posed) dist *= 1.18; // one steady view for a whole move, with room for a raised blade
    else if (pivot.children.some((m) => m.position.lengthSq() > 0)) {
      ({ midY: ty, dist } = fitApart(pivot.children, camera, state.yaw, state.pitch, { midY: ty, dist }));
    }
    camera.position.set(Math.sin(state.yaw) * cp * dist, ty + sp * dist, Math.cos(state.yaw) * cp * dist);
    camera.lookAt(0, ty, 0);
  }

  function frame() {
    resize();
    if (!state.dirty) return;
    state.dirty = false;
    pivot.rotation.set(0, 0, 0);
    placeCamera();
    renderer.render(scene, camera);
    onRender?.();
  }

  /** Move parts from their places: { name: [x, y, z] } in recipe coordinates. */
  function setOffsets(moves) {
    for (const mesh of pivot.children) {
      const [x, y, z] = moves[mesh.name] || [0, 0, 0];
      mesh.position.set(x, z, y);
    }
    state.dirty = true;
  }

  /** Stand in a pose: `transforms` from rig.js by joint, `of` says each part's joint; null stands still. */
  function setPose(transforms, of, unit = 1) {
    const turned = new THREE.Matrix4();
    state.posed = Boolean(transforms);
    for (const mesh of pivot.children) {
      const joint = transforms?.[of[mesh.name]];
      mesh.quaternion.identity();
      mesh.position.set(0, 0, 0);
      if (!joint) continue;
      const [a, b, c] = joint.m;
      mesh.quaternion.setFromRotationMatrix(turned.set(...a, 0, ...b, 0, ...c, 0, 0, 0, 0, 1));
      mesh.position.copy(state.centre).applyQuaternion(mesh.quaternion).sub(state.centre)
        .add(new THREE.Vector3(...joint.t).divideScalar(unit));
    }
    state.dirty = true;
  }

  /** Where each part is on the screen now, in pixels of the canvas as shown. */
  function boxes() {
    resize(); // never draws: onRender may ask for the boxes
    placeCamera();
    camera.updateMatrixWorld();
    return screenBoxes(THREE, pivot.children, camera, canvas.clientWidth, canvas.clientHeight);
  }

  const ray = new THREE.Raycaster();
  /** The name of the part at this place on the screen (client x, y), or null. */
  function pick(x, y) {
    frame();
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), camera);
    return ray.intersectObjects(pivot.children)[0]?.object.name ?? null;
  }

  /** Light up these parts: they keep their colour and the others fade. An empty list: all as before. */
  function highlight(names) {
    for (const mesh of pivot.children) {
      mesh.userData.hex ??= `#${mesh.material.color.getHexString()}`;
      mesh.material.color.set(mesh.userData.hex);
      mesh.material.emissive.set("#000000");
      if (!names.length || names.includes(mesh.name)) continue;
      if (!mesh.material.vertexColors) mesh.material.color.lerp(scene.background, 0.55);
      else { // the colours are in the corners: dim them and lift them toward the backdrop
        mesh.material.color.multiplyScalar(0.45);
        mesh.material.emissive.copy(scene.background).multiplyScalar(0.55);
      }
    }
    state.dirty = true;
  }

  function turnBy(yaw, pitch) {
    state.yaw += yaw;
    state.pitch = Math.max(0.12, Math.min(0.95, state.pitch + pitch));
    state.dirty = true;
  }

  // Pointer drag turns the model with finger or mouse.
  let drag = null, tap = null;
  canvas.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY };
    tap = onTap && e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 6) tap = null;
    turnBy((e.clientX - drag.x) * 0.011, (e.clientY - drag.y) * 0.004);
    drag = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener("pointerup", (e) => {
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) <= 6) onTap(pick(e.clientX, e.clientY), e);
    tap = null;
  });
  for (const ev of ["pointerup", "pointercancel"]) canvas.addEventListener(ev, () => { drag = null; });
  window.addEventListener("resize", () => { state.dirty = true; });
  const loop = () => { frame(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);

  function snapshot(targetCanvas) {
    frame();
    const ctx = targetCanvas.getContext("2d");
    ctx.fillStyle = "#f7f8f4";
    ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
    // Keep aspect ratio so the model never stretches.
    const cw = renderer.domElement.width, ch = renderer.domElement.height;
    const side = Math.min(targetCanvas.width, targetCanvas.height);
    const scale = Math.min(targetCanvas.width / cw, targetCanvas.height / ch) * 0.96;
    ctx.drawImage(renderer.domElement, (targetCanvas.width - cw * scale) / 2, (targetCanvas.height - ch * scale) / 2, cw * scale, ch * scale);
    void side;
  }

  // Render from an explicit azimuth (yaw) and elevation (pitch in radians) into a target canvas.
  function renderAt(targetCanvas, yaw, pitch) {
    resize();
    state.dirty = false;
    const prevYaw = state.yaw, prevPitch = state.pitch;
    state.yaw = yaw; state.pitch = pitch;
    pivot.rotation.set(0, 0, 0);
    placeCamera();
    state.yaw = prevYaw; state.pitch = prevPitch;
    renderer.render(scene, camera);
    const ctx = targetCanvas.getContext("2d");
    ctx.fillStyle = "#eef0e8";
    ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
    ctx.drawImage(renderer.domElement, 0, 0, targetCanvas.width, targetCanvas.height);
  }

  return { setModel, recolourPart, snapshot, frame, renderAt, pick, highlight, turnBy, setOffsets, setPose, boxes };
}
