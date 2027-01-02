// The Photo to 3D page: read the chosen picture, build the model (photo3d-build.js), show and save it.
import * as T from "./vendor/three/three.bundle.min.js";
import { cutViews } from "./photo3d-cut.js";
import { toGlb } from "./photo3d-build.js";
import { buildModel } from "./photo3d-skin.js";

const $ = (id) => document.getElementById(id);
const canvas = $("view"), status = $("status"), save = $("save");
let model = null, stage = null, turn = 0;

function makeStage() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, 0.05, 40), mesh = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ roughness: 0.8 }));
  const key = new T.DirectionalLight(0xfff4e8, 1.6), rim = new T.DirectionalLight(0xdce8ff, 0.9);
  key.position.set(-2, 2, 3); rim.position.set(2, 1, -3);
  scene.add(mesh, new T.HemisphereLight(0xffffff, 0x665548, 1.6), key, rim);
  const controls = new T.OrbitControls(camera, canvas);
  controls.enablePan = false;
  const draw = () => renderer.render(scene, camera);
  canvas.addEventListener("webglcontextrestored", draw);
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

/** The picture as pixels: no larger than 1400 on a side to cut it out, and up to 4096 to paint with. */
async function pixels(file) {
  const picture = await createImageBitmap(file), long = Math.max(picture.width, picture.height);
  const at = (most) => {
    const k = Math.min(1, most / long), flat = Object.assign(document.createElement("canvas"), { width: Math.round(picture.width * k), height: Math.round(picture.height * k) });
    const c = flat.getContext("2d", { willReadFrequently: true });
    c.drawImage(picture, 0, 0, flat.width, flat.height);
    return c.getImageData(0, 0, flat.width, flat.height);
  };
  const small = at(1400);
  return { small, full: long > 1400 ? at(4096) : small };
}

/** The texture of a model as a canvas: three.js draws it, and it is the PNG in the saved file. */
function canvasOf({ width, height, data }) {
  const flat = Object.assign(document.createElement("canvas"), { width, height });
  flat.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data.buffer), width, height), 0, 0);
  return flat;
}

function show(built) {
  stage ??= makeStage();
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(built.positions, 3));
  g.setAttribute("normal", new T.BufferAttribute(built.normals, 3));
  g.setAttribute("uv", new T.BufferAttribute(built.uvs, 2));
  g.setIndex(new T.BufferAttribute(built.index, 1));
  stage.mesh.geometry.dispose();
  stage.mesh.geometry = g;
  const skin = new T.CanvasTexture(built.picture), { material } = stage.mesh;
  Object.assign(skin, { flipY: false, colorSpace: T.SRGBColorSpace, anisotropy: 8 });
  material.map?.dispose();
  material.map = skin;
  material.needsUpdate = true;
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
  const file = event.target.files[0];
  if (!file) return;
  const mine = (turn += 1);
  save.disabled = true;
  model = null;
  status.textContent = "Building your model...";
  try {
    const { small, full } = await pixels(file);
    await new Promise((done) => setTimeout(done, 30)); // let the words show first
    if (mine !== turn) return; // a newer picture was chosen
    const cut = cutViews(small), built = buildModel({ ...cut, full });
    built.picture = canvasOf(built.texture);
    show(built);
    model = built;
    save.disabled = false;
    status.textContent = [cut.count > 1 ? `Done, from ${cut.count} views. Drag to turn.` : "Only a try, from one picture: the sides and the back are a guess. Drag to turn. For a better model, use three views.", ...built.notes].join(" ");
  } catch (error) {
    if (mine !== turn) return; // that picture is no longer the one on the page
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

save.addEventListener("click", async () => {
  const mine = model, png = await new Promise((done) => mine.picture.toBlob(done, "image/png"));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([toGlb(mine, new Uint8Array(await png.arrayBuffer()))], { type: "model/gltf-binary" }));
  link.download = "comet-photo-model.glb";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
});
