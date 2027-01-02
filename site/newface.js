// The New face page: draws the ready head (assets/newface/).
import * as T from "./vendor/three/three.bundle.min.js";

const canvas = document.getElementById("view"), status = document.getElementById("status");

// A small reader for our own GLB: the meshes by name, their numbers as typed arrays.
function readGlb(buffer) {
  const length = new DataView(buffer).getUint32(12, true), start = 28 + length;
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length)));
  const read = (id) => {
    const a = doc.accessors[id], Type = a.componentType === 5126 ? Float32Array : Uint32Array;
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
    return new T.BufferAttribute(new Type(buffer, start + doc.bufferViews[a.bufferView].byteOffset, a.count * size), size);
  };
  return Object.fromEntries(doc.meshes.map(({ name, primitives: [p] }) => {
    const g = new T.BufferGeometry(), names = { POSITION: "position", NORMAL: "normal", COLOR_0: "color", TEXCOORD_0: "uv" };
    for (const [key, id] of Object.entries(p.attributes)) g.setAttribute(names[key], read(id));
    g.setIndex(read(p.indices));
    return [name, g];
  }));
}

async function show() {
  const reply = await fetch("./assets/newface/head.glb");
  if (!reply.ok) throw new Error(`head.glb: ${reply.status}`);
  const head = readGlb(await reply.arrayBuffer());
  const eye = await new T.TextureLoader().loadAsync("./assets/newface/eye.png");
  eye.colorSpace = T.SRGBColorSpace;
  eye.flipY = false;
  const strands = await new T.TextureLoader().loadAsync("./assets/newface/hair.png");
  strands.colorSpace = T.SRGBColorSpace;
  strands.flipY = false;
  strands.anisotropy = 4;

  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(24, 1, 0.05, 20);
  const key = new T.DirectionalLight(0xfff0e0, 2.2), rim = new T.DirectionalLight(0xf0e4dc, 1.2);
  key.position.set(-2, 1.5, 3); rim.position.set(2.5, 1, -2);
  const fill = new T.DirectionalLight(0xfff4ec, 0.6); // from the front, so the eyes don't sit in shadow
  fill.position.set(0.8, 0.2, 2);
  scene.add(new T.HemisphereLight(0xe8f0ff, 0x5a4438, 1.1), key, rim, fill);

  // the mesh runs off the bottom of the view; if turned or tilted, its end is a straight cut
  renderer.clippingPlanes = [new T.Plane(new T.Vector3(0, 1, 0), 0.3)];
  const hair = (more) => new T.MeshStandardMaterial({ map: strands, color: 0x8a5a3a, roughness: 0.9, side: T.DoubleSide, ...more });
  // a plain top, painted pixel by pixel so the round neckline is perfectly clean (metres, 0 = eye height)
  const skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  skin.onBeforeCompile = (shader) => {
    shader.vertexShader = "varying vec3 place;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nplace = position;");
    shader.fragmentShader = "varying vec3 place;\n" + shader.fragmentShader.replace("#include <color_fragment>",
      "#include <color_fragment>\nif (place.y < -0.146 + 0.03 * min(1.0, pow(place.x / 0.075, 2.0))) diffuseColor.rgb = vec3(0.022, 0.07, 0.07);");
  };
  scene.add(
    new T.Mesh(head.skin, skin),
    new T.Mesh(head.hair, hair({ alphaTest: 0.5 })),
    // a second, see-through pass lays the fine strand ends over the hard edge of the first
    new T.Mesh(head.hair, hair({ alphaTest: 0.02, transparent: true, depthWrite: false })),
    new T.Mesh(head.eyes, new T.MeshStandardMaterial({ map: eye, roughness: 0.1, alphaTest: 0.5 })),
  );

  camera.position.set(0.3, 0.03, 0.94);
  const controls = new T.OrbitControls(camera, canvas);
  controls.target.set(0, -0.015, -0.06);
  Object.assign(controls, { enablePan: false, minDistance: 0.45, maxDistance: 2.5, minPolarAngle: 1, maxPolarAngle: 2 });
  const draw = () => renderer.render(scene, camera);
  canvas.addEventListener("webglcontextrestored", draw);
  canvas.addEventListener("keydown", (e) => {
    const by = { ArrowLeft: -0.2, ArrowRight: 0.2 }[e.key];
    if (!by) return;
    e.preventDefault();
    camera.position.sub(controls.target).applyAxisAngle(new T.Vector3(0, 1, 0), by).add(controls.target);
    controls.update(); draw();
  });
  const fit = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    // the distance at which the head (0.31 m tall, 0.24 m wide) just fills the view, on any shape of screen
    const far = Math.max(0.31, 0.24 / camera.aspect) / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)));
    camera.position.sub(controls.target).setLength(far).add(controls.target);
    controls.maxDistance = far * 1.15; // no further out, or the end of the body would show
    controls.update();
    draw();
  };
  controls.addEventListener("change", draw);
  new ResizeObserver(fit).observe(canvas);
  controls.update();
  fit();
  status.textContent = "Drag to turn.";
}

show().catch((error) => {
  console.warn(error);
  status.textContent = "The face could not be shown on this device.";
});
