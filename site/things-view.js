// A model file of a thing on a 3D stage, turned by hand. Reads only our own files: points with their colours, plain materials, a stroke or grain picture on some.
import * as THREE from "./vendor/three/three.bundle.min.js";
import { softNormals } from "./soft-normals.js";
import { addGestures } from "./stage-touch.js";

const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const KIND = { 5121: [Uint8Array, 255], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] };

/** A GLB as a three.js group, at rest (a door stays shut). `redraw` is called when a picture in it has loaded. */
export function group(buffer, redraw = () => {}) {
  const head = new DataView(buffer), long = head.getUint32(12, true);
  const book = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, long))), data = buffer.slice(28 + long);
  const read = (at) => {
    const a = book.accessors[at], v = book.bufferViews[a.bufferView], [Type, top] = KIND[a.componentType], n = SIZE[a.type];
    const from = (v.byteOffset || 0) + (a.byteOffset || 0), step = v.byteStride || n * Type.BYTES_PER_ELEMENT;
    const out = new (a.componentType === 5125 || (a.componentType === 5123 && !a.normalized) ? Uint32Array : Float32Array)(a.count * n);
    for (let i = 0; i < a.count; i += 1) new Type(data, from + i * step, n).forEach((x, k) => { out[i * n + k] = a.normalized ? x / top : x; });
    return new THREE.BufferAttribute(out, n);
  };
  const pictures = new Map();
  const picture = (at) => {
    const source = book.textures[at].source;
    if (pictures.has(source)) return pictures.get(source);
    const image = book.images[source], v = book.bufferViews[image.bufferView], map = new THREE.Texture();
    map.flipY = false;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    createImageBitmap(new Blob([new Uint8Array(data, v.byteOffset || 0, v.byteLength)], { type: image.mimeType }))
      .then((bitmap) => { map.image = bitmap; map.needsUpdate = true; redraw(); });
    pictures.set(source, map);
    return map;
  };
  const material = (m = {}, painted) => {
    const p = m.pbrMetallicRoughness || {}, colour = new THREE.Color().fromArray(p.baseColorFactor || [1, 1, 1]);
    // The ink line is a shell turned inside out: seen only from within, so it must stay one-sided.
    const look = { color: colour, vertexColors: painted, side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide, map: p.baseColorTexture ? picture(p.baseColorTexture.index) : null };
    if (m.extensions?.KHR_materials_unlit) return new THREE.MeshBasicMaterial(look);
    const glow = m.emissiveFactor ? new THREE.Color().fromArray(m.emissiveFactor) : new THREE.Color(0);
    return new THREE.MeshStandardMaterial({ ...look, roughness: p.roughnessFactor ?? 1, metalness: 0, emissive: glow });
  };
  // Where each node stands: in a place the same tree stands in many spots.
  const all = new THREE.Group(), world = [], inside = (i, above) => { const n = book.nodes[i], own = n.matrix ? new THREE.Matrix4().fromArray(n.matrix) : new THREE.Matrix4().compose(new THREE.Vector3().fromArray(n.translation || [0, 0, 0]), new THREE.Quaternion().fromArray(n.rotation || [0, 0, 0, 1]), new THREE.Vector3().fromArray(n.scale || [1, 1, 1])); world[i] = own.premultiply(above); (n.children || []).forEach((k) => inside(k, world[i])); };
  (book.scenes?.[book.scene || 0]?.nodes || []).forEach((i) => inside(i, new THREE.Matrix4()));
  // Skin on bones stands where its bones are; at rest every bone says the same.
  const spot = (n, i) => { if (n.skin === undefined) return world[i]; const skin = book.skins[n.skin], undo = skin.inverseBindMatrices === undefined ? new THREE.Matrix4() : new THREE.Matrix4().fromArray(read(skin.inverseBindMatrices).array); return undo.premultiply(world[skin.joints[0]]); };
  const shapes = book.meshes.map((mesh) => mesh.primitives.map((part) => {
    let shape = new THREE.BufferGeometry(); const { POSITION, NORMAL, COLOR_0, TEXCOORD_0 } = part.attributes;
    shape.setAttribute("position", read(POSITION));
    if (NORMAL !== undefined) shape.setAttribute("normal", read(NORMAL));
    if (COLOR_0 !== undefined) shape.setAttribute("color", read(COLOR_0));
    if (TEXCOORD_0 !== undefined) shape.setAttribute("uv", read(TEXCOORD_0));
    if (part.indices !== undefined) shape.setIndex(read(part.indices));
    if (NORMAL === undefined) { if (shape.index) shape = shape.toNonIndexed(); shape.setAttribute("normal", new THREE.BufferAttribute(softNormals(shape.attributes.position.array), 3)); }
    return [shape, material(book.materials?.[part.material], COLOR_0 !== undefined)];
  }));
  book.nodes.forEach((n, i) => { if (n.mesh !== undefined && world[i]) for (const [shape, paint] of shapes[n.mesh]) { const one = new THREE.Mesh(shape, paint); one.applyMatrix4(spot(n, i)); all.add(one); } });
  return all;
}

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(22, 1, 0.05, 200), pivot = new THREE.Group(), at = { yaw: 0.6, pitch: 0.35, zoom: 1, far: 8, mid: 0.5 };
  const sun = new THREE.DirectionalLight(0xffffff, 1.9);
  sun.position.set(-2, 4, 3);
  scene.add(pivot, sun, new THREE.HemisphereLight(0xeef3ff, 0x8a8078, 1.5));
  let frame = 0, dots = false;
  canvas.addEventListener("webglcontextrestored", () => draw());
  const draw = () => { frame ||= requestAnimationFrame(() => {
    frame = 0;
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300, far = (at.far * Math.max(1, h / w)) / at.zoom;
    renderer.setPixelRatio(dots ? 130 / Math.max(w, h) : Math.min(window.devicePixelRatio || 1, 2));      // pixel look: drawn small, shown big
    canvas.style.imageRendering = dots ? "pixelated" : "auto";
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.near = far / 50; camera.far = far * 4;
    camera.position.set(0, at.mid + Math.sin(at.pitch) * far, Math.cos(at.pitch) * far);
    camera.lookAt(0, at.mid, 0);
    camera.updateProjectionMatrix();
    pivot.rotation.y = at.yaw;
    renderer.render(scene, camera);
  }); };
  new ResizeObserver(draw).observe(canvas);
  const turnBy = (x, y) => { at.yaw += x; at.pitch = Math.max(-0.2, Math.min(1.2, at.pitch + y)); draw(); }, zoomBy = (k) => { at.zoom = Math.max(0.7, Math.min(3.5, at.zoom * k)); draw(); };
  addGestures(canvas, { turnBy, zoomBy, home: () => { at.zoom = 1; draw(); }, tap: () => {} });
  canvas.addEventListener("keydown", (e) => {
    const move = { ArrowLeft: () => turnBy(-0.2, 0), ArrowRight: () => turnBy(0.2, 0), ArrowUp: () => turnBy(0, 0.1), ArrowDown: () => turnBy(0, -0.1), "+": () => zoomBy(1.15), "-": () => zoomBy(1 / 1.15) }[e.key];
    if (move) { e.preventDefault(); move(); }
  });
  return (buffer, pixels = false, facing = 0) => {
    dots = pixels;
    at.yaw = 0.6 - (facing * Math.PI) / 180;      // the front is shown first, as in the picture
    for (const old of pivot.children) old.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
    pivot.clear();
    const one = group(buffer, draw), box = new THREE.Box3().setFromObject(one), middle = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    one.position.set(-middle.x, -box.min.y, -middle.z);
    pivot.add(one);
    at.mid = size.y / 2;
    at.far = size.length() * 2.9;
    draw();
  };
}

let studio = null;
/** One picture of a GLB on a canvas nobody sees: the canvas, to be copied at once. */
export function pictureOf(buffer, { width = 256, height = 256, yaw = 0.6, pitch = 0.35 } = {}) {
  studio ||= (() => {
    const renderer = new THREE.WebGLRenderer({ canvas: document.createElement("canvas"), antialias: true, alpha: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffffff, 1.9);
    sun.position.set(-2, 4, 3); scene.add(sun, new THREE.HemisphereLight(0xeef3ff, 0x8a8078, 1.5));
    return { renderer, scene, camera: new THREE.PerspectiveCamera(22, 1, 0.005, 200) };
  })();
  const { renderer, scene, camera } = studio, one = group(buffer), box = new THREE.Box3().setFromObject(one), middle = box.getCenter(new THREE.Vector3()), far = box.getSize(new THREE.Vector3()).length() * 2.9, turn = new THREE.Group();
  one.position.set(-middle.x, -middle.y, -middle.z); turn.add(one); turn.rotation.y = yaw; scene.add(turn);
  renderer.setSize(width, height, false); camera.aspect = width / height; camera.near = far / 50; camera.far = far * 4;
  camera.position.set(0, Math.sin(pitch) * far, Math.cos(pitch) * far); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); renderer.render(scene, camera);
  scene.remove(turn); turn.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return renderer.domElement;
}
