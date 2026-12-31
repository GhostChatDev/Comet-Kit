// Studio light for pictures, run inside a page (sent as text, so it uses nothing from outside
// its own body). The room it reflects is made by code: a graded sky and soft boxes.
export async function stage({ meshes, shots, wide, high, clay }) {
  const T = await import("http://smooth.local/three.js");
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
  renderer.setPixelRatio(2);
  renderer.setSize(wide, high);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  const scene = new T.Scene(), room = new T.Scene();
  const dome = new T.SphereGeometry(20, 32, 16), up = dome.attributes.position, tones = [];
  for (let i = 0; i < up.count; i++) {
    const h = up.getY(i) / 20, k = h > 0 ? 0.16 + 0.5 * h : 0.16 + 0.1 * h;
    tones.push(k * 0.95, k, k * 1.12);
  }
  dome.setAttribute("color", new T.Float32BufferAttribute(tones, 3));
  room.add(new T.Mesh(dome, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
  const lamp = (colour, strength, at, w, h) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(colour).multiplyScalar(strength), side: T.DoubleSide }));
    m.position.set(...at);
    m.lookAt(0, 1, 0);
    room.add(m);
  };
  lamp(0xfff0dd, 9, [-4, 4, 4], 2.5, 3.5);
  lamp(0xdfeaff, 4, [5, 2, 3], 1.2, 5);
  lamp(0xffffff, 4, [0, 7, 1], 4, 3);
  lamp(0x9fc0ff, 6, [3, 3, -5], 2, 4);
  lamp(0xffd0a0, 3, [-5, 1, -3], 1.5, 3);
  lamp(0x8a6a50, 0.8, [0, -4, 2], 9, 9);
  scene.environment = new T.PMREMGenerator(renderer).fromScene(room, 0.02).texture;
  scene.environmentIntensity = 0.75;
  const key = new T.DirectionalLight(0xffeace, 2.6);
  key.position.set(-2.5, 4, 3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -1.3, right: 1.3, top: 1.5, bottom: -1.5, near: 1, far: 12 });
  Object.assign(key.shadow, { radius: 4, bias: -0.0003, normalBias: 0.012, intensity: 0.85 });
  key.target.position.set(0, 1, 0);
  const rim = new T.DirectionalLight(0x9cc8ff, 2.6);
  rim.position.set(2.5, 2.5, -3);
  const fill = new T.DirectionalLight(0xffd9c0, 0.35);
  fill.position.set(2.5, 0.8, 2.5);
  scene.add(key, key.target, rim, fill);
  const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: 0.4 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const read = (text, Kind) => new Kind(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer);
  const picture = async (url, coded) => {
    const t = await new T.TextureLoader().loadAsync(url);
    Object.assign(t, { flipY: false, colorSpace: coded ? T.SRGBColorSpace : T.NoColorSpace, anisotropy: 8 });
    return t;
  };
  for (const m of meshes) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(read(m.positions, Float32Array), 3));
    g.setAttribute("normal", new T.BufferAttribute(read(m.normals, Float32Array), 3));
    if (m.uv) g.setAttribute("uv", new T.BufferAttribute(read(m.uv, Float32Array), 2));
    if (m.tangents) g.setAttribute("tangent", new T.BufferAttribute(read(m.tangents, Float32Array), 4));
    if (m.colours) g.setAttribute("color", new T.BufferAttribute(read(m.colours, Float32Array), 3));
    g.setIndex(new T.BufferAttribute(read(m.indices, Uint32Array), 1));
    const set = { roughness: m.roughness ?? 1, metalness: m.metalness ?? 1, vertexColors: !!m.colours };
    if (m.map) set.map = await picture(m.map, true);
    if (m.normalMap) set.normalMap = await picture(m.normalMap, false);
    if (m.orm) set.aoMap = set.roughnessMap = set.metalnessMap = await picture(m.orm, false);
    if (clay) Object.assign(set, { map: null, color: new T.Color(0x9a9a9e), metalness: 0, roughness: 0.55, roughnessMap: null, metalnessMap: null, vertexColors: false });
    const mesh = new T.Mesh(g, new T.MeshPhysicalMaterial(set));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  const sheet = document.createElement("canvas");
  sheet.width = wide * shots.length;
  sheet.height = high;
  const pen = sheet.getContext("2d");
  const back = pen.createRadialGradient(sheet.width / 2, high * 0.4, 50, sheet.width / 2, high * 0.5, sheet.width * 0.7);
  back.addColorStop(0, "#3a4252");
  back.addColorStop(1, "#14161c");
  pen.fillStyle = back;
  pen.fillRect(0, 0, sheet.width, high);
  shots.forEach(({ at, far, yaw, pitch = 0.06 }, i) => {
    const eye = new T.PerspectiveCamera(24, wide / high, 0.05, 40);
    eye.position.set(at[0] + far * Math.sin(yaw) * Math.cos(pitch), at[1] + far * Math.sin(pitch), at[2] + far * Math.cos(yaw) * Math.cos(pitch));
    eye.lookAt(...at);
    renderer.render(scene, eye);
    pen.drawImage(renderer.domElement, i * wide, 0, wide, high);
  });
  return sheet.toDataURL("image/png");
}
