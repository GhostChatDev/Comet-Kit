// The 3D view of one low-poly person: flat facets, a soft lamp, a round floor, turning and zoom.
export function stage(THREE, canvas, { fixed = null, ground = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 1, 2000);
  // a strong warm sun from the front, a cool blue one from behind, a pale fill
  scene.add(new THREE.HemisphereLight(0xfff6ea, 0xb08a70, 2.0));
  const sun = new THREE.DirectionalLight(0xffeacc, 2.45), back = new THREE.DirectionalLight(0x86aaff, 1.1);
  sun.position.set(-60, 110, 90);
  back.position.set(70, 40, -90);
  scene.add(sun, back, camera);
  // the sun throws a clear blue shadow on the floor
  if (ground) {
    renderer.shadowMap.enabled = true;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 100, bottom: -60, near: 1, far: 320 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.ShadowMaterial({ color: 0x3c5a96, opacity: 0.45 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.05;
    floor.receiveShadow = true;
    scene.add(floor);
  }
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true }), shine = new THREE.MeshBasicMaterial({ vertexColors: true });
  const steel = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x5a6272, shininess: 40, flatShading: true });
  let meshes = [], yaw = 0.45, tip = 0.1, zoom = 1, middle = 34, reach = 72, sized = "";

  function drop() {
    for (const m of meshes) { scene.remove(m); m.geometry.dispose(); }
    meshes = [];
  }
  /** A new person: what posed(model) gave. */
  function show(parts) {
    drop();
    meshes = parts.map(({ position, color, glow, metal }) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
      geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, glow ? shine : metal ? steel : paint);
      mesh.frustumCulled = false;
      mesh.castShadow = !glow;
      scene.add(mesh);
      return mesh;
    });
    let top = 0, wide = 0;
    for (const { position } of parts) for (let i = 0; i < position.length; i += 3) {
      top = Math.max(top, position[i + 1]);
      wide = Math.max(wide, Math.hypot(position[i], position[i + 2]));
    }
    [middle, reach] = [top / 2, Math.max(top + 9, wide * 2.3)];
  }
  /** The same person in another pose. */
  function move(parts) {
    parts.forEach(({ position }, i) => {
      const at = meshes[i].geometry.getAttribute("position");
      at.array.set(position);
      at.needsUpdate = true;
      meshes[i].geometry.computeVertexNormals();
    });
  }
  function draw() {
    const [w, h] = fixed ?? [canvas.clientWidth, canvas.clientHeight];
    if (sized !== `${w} ${h}`) {
      sized = `${w} ${h}`;
      renderer.setPixelRatio(fixed ? 1 : Math.min(2, devicePixelRatio));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    // Far enough for the height, or for the width on a narrow screen.
    const half = Math.tan((camera.fov * Math.PI) / 360), far = Math.max(reach / 2 / half, (reach * 0.62) / 2 / (half * camera.aspect)) / zoom;
    camera.position.set(Math.sin(yaw) * Math.cos(tip) * far, middle + Math.sin(tip) * far, Math.cos(yaw) * Math.cos(tip) * far);
    camera.lookAt(0, middle, 0);
    renderer.render(scene, camera);
  }
  return {
    show, move, draw,
    picture: () => canvas.toDataURL("image/png"),
    free: () => { drop(); renderer.dispose(); renderer.forceContextLoss(); },
    turnBy: (x, y) => { yaw -= x; tip = Math.max(-0.3, Math.min(1.1, tip + y)); },
    zoomBy: (k) => { zoom = Math.max(0.6, Math.min(3, zoom * k)); },
    home: () => { [yaw, tip, zoom] = [0.45, 0.1, 1]; },
  };
}
