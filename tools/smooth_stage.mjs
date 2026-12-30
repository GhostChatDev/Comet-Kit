// Runs inside the browser page of tools/smooth_picture.mjs: the lights, the floor and the views.
// It is sent to the page as text, so it uses nothing from outside its own body.
export async function stage({ meshes, face }) {
  const T = await import("http://smooth.local/three.js");
  const views = face ? [0.32] : [0, 0.65, Math.PI / 2, Math.PI + 0.45];
  const wide = face ? 1100 : 600, high = face ? 1000 : 720;
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
  renderer.setSize(wide, high);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();

  const room = new T.Scene();
  room.background = new T.Color(0x2a3444);
  const lamp = (colour, strength, at, w, h) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(colour).multiplyScalar(strength), side: T.DoubleSide }));
    m.position.set(...at);
    m.lookAt(0, 1, 0);
    room.add(m);
  };
  lamp(0xfff0dd, 6, [-4, 5, 4], 3, 3);
  lamp(0xcfe0ff, 2.5, [5, 3, 2], 2, 4);
  lamp(0xffffff, 3, [0, 7, 0], 4, 4);
  lamp(0x88b0ff, 3, [1, 3, -6], 6, 2);
  lamp(0x7a6050, 1, [0, -3, 0], 9, 9);
  scene.environment = new T.PMREMGenerator(renderer).fromScene(room, 0.03).texture;
  scene.environmentIntensity = 0.6;

  const key = new T.DirectionalLight(0xffeace, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 3, bottom: -2.5 });
  Object.assign(key.shadow, { radius: 6, bias: -0.0005, normalBias: 0.02 });
  const rim = new T.DirectionalLight(0x9cc8ff, 2.2);
  scene.add(key, rim);

  const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: 0.38 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const read = (text, Kind) => new Kind(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer);
  const LOOKS = {
    skin: { roughness: 0.55, clearcoat: 0.18, clearcoatRoughness: 0.45 },
    fur: { roughness: 0.92, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new T.Color(0xffd9b0) },
    soft: { roughness: 0.88, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new T.Color(0x8890a0) },
    metal: { roughness: 0.36, metalness: 0.75 },
    shiny: { roughness: 0.16, clearcoat: 0.8, clearcoatRoughness: 0.08 },
  };
  const box = new T.Box3(), eyes = new T.Box3();
  for (const m of meshes) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(read(m.positions, Float32Array), 3));
    g.setAttribute("normal", new T.BufferAttribute(read(m.normals, Float32Array), 3));
    g.setAttribute("color", new T.BufferAttribute(read(m.colours, Float32Array), 3));
    g.setIndex(new T.BufferAttribute(read(m.indices, Uint32Array), 1));
    const material = m.look === "glow" ? new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
      : new T.MeshPhysicalMaterial({ vertexColors: true, ...LOOKS[m.look] });
    const mesh = new T.Mesh(g, material);
    mesh.castShadow = mesh.receiveShadow = m.look !== "glow";
    scene.add(mesh);
    g.computeBoundingBox();
    box.union(g.boundingBox);
    if (m.name === "eyes") eyes.union(g.boundingBox);
  }

  const out = Object.assign(document.createElement("canvas"), { width: wide * views.length, height: high });
  const paint = out.getContext("2d");
  const back = paint.createRadialGradient(out.width / 2, high * 0.45, 50, out.width / 2, high * 0.45, out.width * 0.6);
  back.addColorStop(0, "#2f4a55");
  back.addColorStop(1, "#141c26");
  paint.fillStyle = back;
  paint.fillRect(0, 0, out.width, high);

  const size = box.getSize(new T.Vector3()), middle = box.getCenter(new T.Vector3());
  const camera = new T.PerspectiveCamera(24, wide / high, 0.1, 80);
  const reach = Math.tan((12 * Math.PI) / 180);
  views.forEach((turn, i) => {
    let target = middle;
    let far = Math.max(size.y, Math.max(size.x, size.z) / (wide / high)) * 0.56 / reach + size.z / 2;
    let up = 0.14;
    if (face) {
      const c = eyes.getCenter(new T.Vector3()), w = eyes.getSize(new T.Vector3()).x;
      target = new T.Vector3(0, c.y - w * 0.04, c.z - 0.1);
      far = (w * 1.2) / reach;
      up = 0.04;
    }
    const side = new T.Vector3(Math.sin(turn), up, Math.cos(turn)).normalize();
    camera.position.copy(target).addScaledVector(side, far);
    camera.lookAt(target);
    const lit = turn > 2.5 ? turn - 1.2 : turn * 0.5;
    key.position.set(Math.sin(lit - 0.6) * 5, 5, Math.cos(lit - 0.6) * 5);
    rim.position.set(Math.sin(turn + 2.5) * 5, 3, Math.cos(turn + 2.5) * 5);
    renderer.render(scene, camera);
    paint.drawImage(renderer.domElement, i * wide, 0);
  });
  return out.toDataURL("image/png");
}
