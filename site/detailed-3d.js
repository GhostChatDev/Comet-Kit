// Controller for the separate Detailed 3D Bust viewer (site/detailed-3d.html).
// Loads the exact exported PBR GLBs, lets users inspect clay vs finished vs normals vs wire,
// switch silhouette presets and lighting rigs, turn with touch/mouse, reset view, and download GLB.
import * as THREE from "./vendor/three/three.bundle.min.js";
import { loadGlbGroup } from "./detailed-3d-loader.js";
import { disposeLoaded, resizeViewer, createPresetLoader } from "./detailed-3d-controls.js";

const byId = (id) => document.getElementById(id);
const ASSET_BASE = "./assets/detailed3d";

const state = {
  manifest: null,
  currentId: "beacon",
  currentBytes: null,
  currentFilename: "",
  mode: "pbr",
  lightPreset: "studio",
  spinning: false,
  yaw: 0.42,
  pitch: 0.14,
  zoom: 1.0,
  dirty: true,
  loaded: null,
};

function setStatus(text, isError = false) {
  const el = byId("status");
  el.textContent = text;
  el.classList.toggle("error", isError);
}

/** Build a soft procedural studio environment map using PMREM (no external HDR download). */
function makeStudioEnv(renderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#202428");
  const panel = (color, intensity, pos, size) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(size[0], size[1]),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }),
    );
    m.position.set(pos[0], pos[1], pos[2]);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  };
  panel("#fff4df", 3.2, [4, 5, 4], [5, 5]);
  panel("#c9def5", 2.0, [-5, 3, 2], [6, 4]);
  panel("#ffe6be", 2.6, [0, 3, -5], [6, 2.5]);
  panel("#3c4347", 0.9, [0, -4, 0], [10, 10]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

function initViewer() {
  const canvas = byId("stage");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
  } catch {
    byId("fallback").hidden = false;
    canvas.hidden = true;
    setStatus("WebGL is unavailable on this device. You can still download the GLB files below.", true);
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#1d2023");
  scene.environment = makeStudioEnv(renderer);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 20);
  const pivot = new THREE.Group();
  scene.add(pivot);

  const hemi = new THREE.HemisphereLight("#e8eff5", "#2d2a26", 0.95);
  const keyLight = new THREE.DirectionalLight("#fff2de", 2.6);
  keyLight.position.set(1.4, 2.1, 1.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.2;
  keyLight.shadow.camera.far = 8;
  keyLight.shadow.camera.left = -0.35;
  keyLight.shadow.camera.right = 0.35;
  keyLight.shadow.camera.top = 0.38;
  keyLight.shadow.camera.bottom = -0.20;
  keyLight.shadow.bias = -0.0008;

  const rimLight = new THREE.DirectionalLight("#a8d4f0", 1.35);
  rimLight.position.set(-1.6, 1.1, -1.6);
  const lanternLight = new THREE.PointLight("#ffbe62", 0.0, 0.8, 2);
  lanternLight.position.set(0, 0.11, 0.16);
  scene.add(hemi, keyLight, rimLight, lanternLight);

  // Subtle dark plinth & shadow catcher so the bust sits grounded on a shelf.
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 48),
    new THREE.MeshStandardMaterial({ color: "#282c30", roughness: 0.92, metalness: 0.05 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const clayMat = new THREE.MeshStandardMaterial({ color: "#b9b4aa", roughness: 0.72, metalness: 0.04 });
  const normalMat = new THREE.MeshNormalMaterial();
  const wireMat = new THREE.MeshBasicMaterial({ color: "#62d4c8", wireframe: true });

  function applyLightPreset(preset) {
    state.lightPreset = preset;
    if (preset === "side") {
      scene.background.set("#15181b");
      hemi.intensity = 0.4;
      keyLight.position.set(2.4, 0.9, 0.35);
      keyLight.color.set("#fff0d4");
      keyLight.intensity = 3.2;
      rimLight.position.set(-2.2, 1.0, -0.9);
      rimLight.color.set("#72c8ea");
      rimLight.intensity = 2.0;
      lanternLight.intensity = 0.0;
    } else if (preset === "lantern") {
      scene.background.set("#12171a");
      hemi.intensity = 0.32;
      keyLight.position.set(-1.1, 1.8, 0.7);
      keyLight.color.set("#9ab6d6");
      keyLight.intensity = 1.1;
      rimLight.position.set(1.2, 1.2, -1.6);
      rimLight.color.set("#ffd090");
      rimLight.intensity = 1.2;
      lanternLight.intensity = 1.8;
    } else {
      scene.background.set("#1d2023");
      hemi.intensity = 0.95;
      keyLight.position.set(1.4, 2.1, 1.8);
      keyLight.color.set("#fff2de");
      keyLight.intensity = 2.6;
      rimLight.position.set(-1.6, 1.1, -1.6);
      rimLight.color.set("#a8d4f0");
      rimLight.intensity = 1.35;
      lanternLight.intensity = 0.0;
    }
    state.dirty = true;
  }

  function applyMode(mode) {
    state.mode = mode;
    if (!state.loaded) return;
    state.loaded.group.traverse((child) => {
      if (!child.isMesh) return;
      if (mode === "clay") child.material = clayMat;
      else if (mode === "normals") child.material = normalMat;
      else if (mode === "wire") child.material = wireMat;
      else child.material = child.userData.pbrMaterial;
    });
    state.dirty = true;
  }

  function resize() {
    state.dirty = resizeViewer({ canvas, renderer, camera, dpr: renderer.getPixelRatio(), dirty: state.dirty }).dirty;
  }

  function placeCamera() {
    const dist = (window.innerWidth < 700 ? 0.68 : 0.62) * state.zoom;
    const ty = 0.12;
    const cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
    camera.position.set(Math.sin(state.yaw) * cp * dist, ty + sp * dist, Math.cos(state.yaw) * cp * dist);
    camera.lookAt(0, ty, 0);
  }

  let lastTime = 0;
  function loop(now) {
    if (state.spinning && lastTime) {
      state.yaw += Math.min(0.05, (now - lastTime) / 1000) * 0.65;
      state.dirty = true;
    }
    lastTime = now;
    resize();
    if (state.dirty) {
      state.dirty = false;
      placeCamera();
      renderer.render(scene, camera);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Pointer drag turns the bust; wheel zooms lightly.
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    state.yaw -= (e.clientX - drag.x) * 0.011;
    state.pitch = Math.max(-0.22, Math.min(0.85, state.pitch + (e.clientY - drag.y) * 0.007));
    drag = { x: e.clientX, y: e.clientY };
    state.dirty = true;
  });
  for (const ev of ["pointerup", "pointercancel"]) canvas.addEventListener(ev, () => { drag = null; });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    state.zoom = Math.max(0.65, Math.min(1.85, state.zoom + e.deltaY * 0.0008));
    state.dirty = true;
  }, { passive: false });
  canvas.addEventListener("keydown", (e) => {
    const by = { ArrowLeft: [0.2, 0], ArrowRight: [-0.2, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key];
    if (!by) return;
    e.preventDefault();
    state.yaw += by[0];
    state.pitch = Math.max(-0.22, Math.min(0.85, state.pitch + by[1]));
    state.dirty = true;
  });
  window.addEventListener("resize", () => { state.dirty = true; });
  canvas.addEventListener("webglcontextrestored", () => { scene.environment = makeStudioEnv(renderer); state.dirty = true; });

  return {
    applyLightPreset,
    applyMode,
    setModel(loaded) {
      while (pivot.children.length) pivot.remove(pivot.children[0]);
      if (state.loaded) disposeLoaded(state.loaded);
      loaded.group.traverse((c) => {
        if (c.isMesh) c.userData.pbrMaterial = c.material;
      });
      pivot.add(loaded.group);
      state.loaded = loaded;
      applyMode(state.mode);
      state.dirty = true;
    },
    setView(yaw, pitch) {
      state.yaw = yaw;
      state.pitch = pitch;
      state.zoom = 1.0;
      state.dirty = true;
    },
  };
}

function updateStats(item, bytesLen) {
  byId("stat-tris").textContent = Number(item.triangles).toLocaleString();
  byId("stat-verts").textContent = Number(item.vertices).toLocaleString();
  byId("stat-size").textContent = `${Math.round(bytesLen / 1024).toLocaleString()} KB`;
  byId("stat-maps").textContent = `${item.images} embedded PNGs`;
  byId("preset-summary").textContent = item.summary;
}

function bindChipGroup(selector, onPick) {
  const buttons = [...document.querySelectorAll(selector)];
  for (const btn of buttons) {
    btn.addEventListener("click", () => {
      for (const b of buttons) b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      onPick(btn.dataset.value);
    });
  }
}

let loadPreset = null;

/** Load one preset through the shared loader: fetch, decode, stats, status, download button. */
function loadPresetById(viewer, id) {
  loadPreset ??= createPresetLoader({
    baseUrl: ASSET_BASE,
    fetch,
    decode: loadGlbGroup,
    viewer,
    getItem: (itemId) => state.manifest?.items?.find((x) => x.id === itemId) ?? null,
    onStart: (item) => {
      state.currentId = item.id;
      state.currentFilename = item.file;
    },
    onStatus: (text, isError) => setStatus(text, isError),
    onDownload: (disabled) => { byId("dl-glb").disabled = disabled; },
    onBytes: (bytes, item) => {
      state.currentBytes = bytes;
      state.currentFilename = item.file;
    },
    onStats: (item, bytesLen) => updateStats(item, bytesLen),
  });
  return loadPreset.selectPreset(id);
}

async function main() {
  const viewer = initViewer();
  bindChipGroup("[data-mode]", (val) => viewer?.applyMode(val));
  bindChipGroup("[data-light]", (val) => viewer?.applyLightPreset(val));
  byId("reset").addEventListener("click", () => {
    state.spinning = false;
    byId("spin").setAttribute("aria-pressed", "false");
    viewer?.setView(0.42, 0.14);
  });
  byId("spin").addEventListener("click", (e) => {
    state.spinning = !state.spinning;
    e.currentTarget.setAttribute("aria-pressed", state.spinning ? "true" : "false");
  });
  byId("dl-glb").addEventListener("click", () => {
    if (!state.currentBytes) return;
    const blob = new Blob([state.currentBytes], { type: "model/gltf-binary" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = state.currentFilename || "lantern_keeper.glb";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  try {
    const res = await fetch(`${ASSET_BASE}/manifest.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.manifest = await res.json();
    const row = byId("presets");
    row.innerHTML = "";
    for (const item of state.manifest.items) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip";
      btn.textContent = item.name;
      btn.dataset.preset = item.id;
      btn.setAttribute("aria-pressed", item.id === state.currentId ? "true" : "false");
      btn.addEventListener("click", () => {
        for (const b of row.querySelectorAll(".chip")) b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        loadPresetById(viewer, item.id);
      });
      row.appendChild(btn);
    }
    await loadPresetById(viewer, state.currentId);
  } catch (err) {
    setStatus(`Could not load detailed 3D manifest: ${err.message}`, true);
  }
}

main();
