// Three.js preview scene for named recipe parts (local vendor copy, no CDN).
import * as THREE from "./vendor/three/three.bundle.min.js";
import { colourHex } from "./recipe-voxels.js";

// Page geometry for one part: recipe (x, y, z) -> three (x, z, y).
// Swapping y and z has determinant -1, so flip triangle order to i, i+2, i+1 (outward faces).
export function partGeometry(THREE, part) {
  const m = part.solid.getMesh();
  const pos = new Float32Array((m.vertProperties.length / m.numProp) * 3);
  for (let v = 0, o = 0; v < m.vertProperties.length; v += m.numProp, o += 3) {
    pos[o] = m.vertProperties[v];
    pos[o + 1] = m.vertProperties[v + 2];
    pos[o + 2] = m.vertProperties[v + 1];
  }
  const idx = [];
  for (let i = 0; i < m.triVerts.length; i += 3) idx.push(m.triVerts[i], m.triVerts[i + 2], m.triVerts[i + 1]);
  const p = pos;
  const faces = idx.length / 3;
  const fnx = new Float32Array(faces), fny = new Float32Array(faces), fnz = new Float32Array(faces);
  const cornerKey = (i) => `${Math.round(p[idx[i] * 3] * 1e4)},${Math.round(p[idx[i] * 3 + 1] * 1e4)},${Math.round(p[idx[i] * 3 + 2] * 1e4)}`;
  const groups = new Map();
  for (let f = 0; f < faces; f += 1) {
    const a = idx[f * 3] * 3, b = idx[f * 3 + 1] * 3, c = idx[f * 3 + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    fnx[f] = nx / len; fny[f] = ny / len; fnz[f] = nz / len;
    for (let k = 0; k < 3; k += 1) {
      const key = cornerKey(f * 3 + k);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(f);
    }
  }
  const out = new Float32Array(faces * 9), normals = new Float32Array(faces * 9);
  for (let f = 0; f < faces; f += 1) {
    for (let k = 0; k < 3; k += 1) {
      const vi = idx[f * 3 + k] * 3, o = f * 9 + k * 3;
      out[o] = p[vi]; out[o + 1] = p[vi + 1]; out[o + 2] = p[vi + 2];
      let ax = 0, ay = 0, az = 0;
      for (const other of groups.get(cornerKey(f * 3 + k))) {
        if (fnx[f] * fnx[other] + fny[f] * fny[other] + fnz[f] * fnz[other] < 0.766) continue;
        ax += fnx[other]; ay += fny[other]; az += fnz[other];
      }
      const len = Math.hypot(ax, ay, az) || 1;
      normals[o] = ax / len; normals[o + 1] = ay / len; normals[o + 2] = az / len;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(out, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  g.computeBoundingBox();
  return g;
}

// `onTap(name, event)` is called for a tap on the model (null beside it); a drag turns, never taps.
export function createViewer(canvas, { onTap } = {}) {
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

  function setModel(parts, recipe) {
    clearParts();
    state.parts = parts.map((p) => ({ name: p.name, colour: p.colour, solid: p.solid }));
    state.palette = recipe.palette || {};
    const boxes = [];
    const geos = parts.map((part) => {
      const g = partGeometry(THREE, part);
      boxes.push(g.boundingBox);
      return g;
    });
    const all = new THREE.Box3();
    boxes.forEach((b) => all.union(b));
    const size = all.getSize(new THREE.Vector3());
    const centre = all.getCenter(new THREE.Vector3());
    state.span = Math.max(Math.hypot(size.x, size.z) * 0.85, size.y * 1.05, 1);
    state.midY = size.y * 0.45;
    geos.forEach((g, i) => {
      const p = state.parts[i];
      if (!p || g.attributes.position.count === 0) { g.dispose(); return; }
      g.translate(-centre.x, -all.min.y, -centre.z);
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(colourHex(p.colour, state.palette)),
        roughness: 0.78, metalness: 0.02,
      });
      const mesh = new THREE.Mesh(g, mat);
      mesh.name = p.name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      pivot.add(mesh);
    });
    state.yaw = -0.55;
    state.pitch = 0.38;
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
    const dist = s * (window.innerWidth < 700 ? 2.45 : 2.15);
    const ty = state.midY ?? s * 0.4;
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
      if (names.length && !names.includes(mesh.name)) mesh.material.color.lerp(scene.background, 0.7);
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

  return { setModel, recolourPart, snapshot, frame, renderAt, pick, highlight, turnBy };
}
