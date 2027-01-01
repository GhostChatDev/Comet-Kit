// The Photo to 3D page: read the chosen picture, build the model (photo3d-build.js), show and save it.
import * as T from "./vendor/three/three.bundle.min.js";
import { cutViews } from "./photo3d-cut.js";
import { fill, surface, toGlb } from "./photo3d-build.js";

const $ = (id) => document.getElementById(id);
const canvas = $("view"), status = $("status"), save = $("save");
let model = null, stage = null, turn = 0;

function makeStage() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, 0.05, 40), mesh = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  const key = new T.DirectionalLight(0xfff4e8, 1.6), rim = new T.DirectionalLight(0xdce8ff, 0.9);
  key.position.set(-2, 2, 3); rim.position.set(2, 1, -3);
  scene.add(mesh, new T.HemisphereLight(0xffffff, 0x665548, 1.6), key, rim);
  const controls = new T.OrbitControls(camera, canvas);
  controls.enablePan = false;
  const draw = () => renderer.render(scene, camera);
  const fit = () => {
    if (!canvas.clientWidth) return;
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    draw();
  };
  controls.addEventListener("change", draw);
  new ResizeObserver(fit).observe(canvas);
  return { mesh, camera, controls, fit };
}

/** The picture as pixels, no larger than 1400 on a side. */
async function pixels(file) {
  const picture = await createImageBitmap(file), k = Math.min(1, 1400 / Math.max(picture.width, picture.height));
  const flat = document.createElement("canvas");
  flat.width = Math.round(picture.width * k); flat.height = Math.round(picture.height * k);
  const c = flat.getContext("2d", { willReadFrequently: true });
  c.drawImage(picture, 0, 0, flat.width, flat.height);
  return c.getImageData(0, 0, flat.width, flat.height);
}

function show(built) {
  stage ??= makeStage();
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(built.positions, 3));
  g.setAttribute("normal", new T.BufferAttribute(built.normals, 3));
  g.setAttribute("color", new T.BufferAttribute(built.colors, 3));
  g.setIndex(new T.BufferAttribute(built.index, 1));
  stage.mesh.geometry.dispose();
  stage.mesh.geometry = g;
  g.computeBoundingSphere();
  const { center, radius } = g.boundingSphere;
  canvas.hidden = false;
  stage.fit();
  const far = radius / Math.sin(T.MathUtils.degToRad(14)) / Math.min(1, stage.camera.aspect * 1.3);
  stage.controls.target.copy(center);
  stage.camera.position.set(center.x + far * 0.3, center.y + far * 0.08, center.z + far * 0.95);
  stage.controls.update();
  stage.fit();
}

$("file").addEventListener("change", async (event) => {
  const file = event.target.files[0], mine = (turn += 1);
  if (!file) return;
  save.disabled = true;
  model = null;
  status.textContent = "Building your model...";
  try {
    const data = await pixels(file);
    await new Promise((done) => setTimeout(done, 30)); // let the words show first
    if (mine !== turn) return; // a newer picture was chosen
    const cut = cutViews(data), built = surface(fill(cut));
    show(built);
    model = built;
    save.disabled = false;
    status.textContent = cut.count > 1 ? `Done, from ${cut.count} views. Drag to turn.` : "Done, from one picture: the back is a guess. Drag to turn.";
  } catch (error) {
    console.warn(error);
    canvas.hidden = true;
    status.textContent = error.name === "Error" ? error.message : "That file could not be read as a picture.";
  }
});

$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("words").value);
    status.textContent = "Words copied.";
  } catch {
    $("words").select();
    status.textContent = "Copy the marked words.";
  }
});

save.addEventListener("click", () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([toGlb(model)], { type: "model/gltf-binary" }));
  link.download = "comet-photo-model.glb";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
});
