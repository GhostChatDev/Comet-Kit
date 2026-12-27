// Three.js preview scene for named recipe parts (local vendor copy, no CDN).
import * as THREE from "./vendor/three/three.bundle.min.js";
import { colourHex } from "./recipe-voxels.js";

export function createViewer(canvas) {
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
    new THREE.ShadowMaterial({ color: "#2b362d", opacity: 0.16 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(32, 64),
    new THREE.MeshStandardMaterial({ color: "#e7e9df", roughness: 1 }),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = -0.02;
  disc.receiveShadow = true;
  scene.add(disc);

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
    // Recipe (x right, y front, z up) -> three (x, y=z_up, z=y_front): swapping y and z
    // turns the left-handed recipe frame into right-handed three coords with front at +z.
    const boxes = [];
    const geos = parts.map((part) => {
      const m = part.solid.getMesh();
      const pos = new Float32Array(m.vertProperties.length / m.numProp * 3);
      for (let v = 0, o = 0; v < m.vertProperties.length; v += m.numProp, o += 3) {
        pos[o] = m.vertProperties[v];
        pos[o + 1] = m.vertProperties[v + 2];
        pos[o + 2] = m.vertProperties[v + 1];
      }
      const idx = [];
      for (let i = 0; i < m.triVerts.length; i += 3) idx.push(m.triVerts[i], m.triVerts[i + 1], m.triVerts[i + 2]);
      let g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setIndex(idx);
      // Crisp flat faces per triangle: no smeared normals across roof/wall corners.
      const flat = g.toNonIndexed();
      g.dispose();
      g = flat;
      g.computeVertexNormals();
      g.computeBoundingBox();
      boxes.push(g.boundingBox);
      return g;
    });
    const all = new THREE.Box3();
    boxes.forEach((b) => all.union(b));
    const size = all.getSize(new THREE.Vector3());
    const centre = all.getCenter(new THREE.Vector3());
    state.span = Math.max(size.x, size.y, size.z, 1);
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
    const mesh = pivot.children.find((m) => m.name === name);
    if (mesh) mesh.material.color.set(hex);
    const p = state.parts.find((x) => x.name === name);
    if (p) p.colour = hex;
    state.dirty = true;
  }

  function frame() {
    resize();
    if (!state.dirty) return;
    state.dirty = false;
    const s = state.span;
    pivot.rotation.set(0, 0, 0);
    const camDist = s * (window.innerWidth < 700 ? 3.0 : 2.6);
    camera.position.set(0, s * 0.95, camDist);
    camera.lookAt(0, s * 0.4, 0);
    pivot.rotation.y = state.yaw;
    renderer.render(scene, camera);
  }

  // Pointer drag turns the model with finger or mouse.
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    state.yaw += (e.clientX - drag.x) * 0.011;
    state.pitch = Math.max(0.12, Math.min(0.95, state.pitch + (e.clientY - drag.y) * 0.004));
    drag = { x: e.clientX, y: e.clientY };
    state.dirty = true;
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
    const s = state.span;
    const dist = s * 2.55;
    const cp = Math.cos(pitch);
    camera.position.set(s * 0.45 + dist * Math.sin(yaw) * cp, dist * Math.sin(pitch), dist * Math.cos(yaw) * cp);
    camera.lookAt(0, s * 0.42, 0);
    pivot.rotation.set(0, 0, 0);
    renderer.render(scene, camera);
    const ctx = targetCanvas.getContext("2d");
    ctx.fillStyle = "#eef0e8";
    ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
    ctx.drawImage(renderer.domElement, 0, 0, targetCanvas.width, targetCanvas.height);
  }

  return { setModel, recolourPart, snapshot, frame, renderAt };
}
