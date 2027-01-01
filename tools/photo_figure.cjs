// Test pictures for Photo to 3D: our own person (the free CC0 body) in a white top on a plain background, with a
// shadow on the floor; once from the front, and once as front, left side and back. Needs Playwright.
//   node tools/photo_figure.cjs OUT_FOLDER [background, '#1fd655'] [name, green]
// tests/photos/figure_*.jpg are these pictures, saved as JPEG (quality 88).
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const site = path.join(__dirname, "..", "site"), out = process.argv[2], bg = process.argv[3] || "#ffffff", tag = process.argv[4] || "white";
const T = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".jpg": "image/jpeg", ".png": "image/png" };
const page0 = `<body style="margin:0"><script type="module">
import * as T from "/vendor/three/three.bundle.min.js";
import { readKit, buildPerson, lookOf } from "/person-kit.js";
import { rigOf, moveOf } from "/person-moves.js";
window.go = async (bg) => {
  const kit = readKit(await (await fetch("/assets/people/kit.glb")).arrayBuffer());
  const built = buildPerson(kit, { outfit: "courier", hair: "bob", hairColour: "brown", skin: "tan" }, { morphs: [] });
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); document.body.append(r.domElement);
  r.toneMapping = T.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(); scene.background = new T.Color(bg);
  const key = new T.DirectionalLight(0xffffff, 1.5); key.position.set(-0.5, 5, 1.2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 9; key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 9 });
  scene.add(key, new T.HemisphereLight(0xffffff, 0xe2e0de, 2.25));
  const floor = new T.Mesh(new T.PlaneGeometry(9, 9), new T.ShadowMaterial({ opacity: 0.28 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const load = (f, c) => new Promise((ok) => { const t = new T.TextureLoader().load("/" + f, () => ok(t)); Object.assign(t, { flipY: false, colorSpace: c ? T.SRGBColorSpace : T.NoColorSpace, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping }); });
  const group = new T.Group(), bones = built.bones.map((n) => Object.assign(new T.Bone(), { name: n }));
  bones.forEach((b, i) => { const p = built.parents[i]; b.position.set(...(p < 0 ? built.joints[i] : built.joints[i].map((v, k) => v - built.joints[p][k]))); (p < 0 ? group : bones[p]).add(b); });
  group.updateMatrixWorld(true); const sk = new T.Skeleton(bones);
  for (const m of built.meshes) {
    const g = new T.BufferGeometry(), put = (n, a, k, f) => g.setAttribute(n, new T.BufferAttribute(a, k, f)), look = lookOf(built.person, m.mat);
    put("position", m.positions, 3); put("normal", m.normals, 3); put("uv", m.uv, 2); put("skinIndex", m.joints, 4); put("skinWeight", m.weights, 4, true); g.setIndex(new T.BufferAttribute(m.indices, 1));
    const white = /hoodie/.test(m.mat), o = { roughness: 0.9, side: m.both ? T.DoubleSide : T.FrontSide };
    if (look.colour && !white) o.map = await load(look.colour, true);
    if (look.tint) o.color = white ? new T.Color(0.98, 0.98, 0.985) : new T.Color().setRGB(...look.tint.map((v) => v / 255), T.SRGBColorSpace);
    if (/scarf/.test(m.mat)) o.color = new T.Color(0x9c3b2c);
    if (look.cut) o.alphaTest = look.cut; if (look.soft) Object.assign(o, { transparent: true, depthWrite: false });
    const mesh = new T.SkinnedMesh(g, new T.MeshStandardMaterial(o)); mesh.castShadow = !look.soft; mesh.receiveShadow = true; mesh.frustumCulled = false; group.add(mesh); mesh.bind(sk, new T.Matrix4());
  }
  scene.add(group);
  const f = moveOf(rigOf(built), "idle").frames[0]; bones.forEach((b, j) => b.quaternion.set(...f.local[j])); bones[0].position.set(...built.joints[0].map((v, c) => v + f.hips[c]));
  const ink = Object.assign(document.createElement("canvas"), { width: 128, height: 128 }), pen = ink.getContext("2d"), fade = pen.createRadialGradient(64, 64, 2, 64, 64, 64);
  fade.addColorStop(0, "rgb(0 0 0 / 50%)"); fade.addColorStop(0.5, "rgb(0 0 0 / 22%)"); fade.addColorStop(1, "rgb(0 0 0 / 0%)"); pen.fillStyle = fade; pen.fillRect(0, 0, 128, 128);
  const spot = new T.Mesh(new T.PlaneGeometry(1.0, 0.75), new T.MeshBasicMaterial({ map: new T.CanvasTexture(ink), transparent: true, depthWrite: false })); spot.rotation.x = -Math.PI / 2; spot.position.set(0.03, 0.003, 0.05); scene.add(spot);
  bones.forEach((b) => { const m = /^upperarm_(l|r)$/.exec(b.name); if (m) b.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), m[1] === "l" ? 0.1 : -0.1)); });
  const cam = new T.PerspectiveCamera(8, 1, 1, 60);
  window.shot = (w, h, views, tall) => { r.setSize(w, h); r.setScissorTest(true); const vw = w / views.length; views.forEach((a, i) => { r.setViewport(i * vw, 0, vw, h); r.setScissor(i * vw, 0, vw, h); cam.aspect = vw / h; const d = tall / 2 / Math.tan(Math.PI * 4 / 180), t = a * Math.PI / 180; cam.position.set(Math.sin(t) * d, 1.3, Math.cos(t) * d); cam.lookAt(0, 0.84, 0); cam.updateProjectionMatrix(); r.render(scene, cam); }); return r.domElement.toDataURL("image/png"); };
};
window.ok = 1;
</script>`;
(async () => {
  const s = http.createServer((q, a) => { const u = q.url.split("?")[0]; if (u === "/x.html") return a.writeHead(200, { "content-type": "text/html" }).end(page0); const f = path.join(site, u); if (!fs.existsSync(f)) return a.writeHead(404).end(); a.writeHead(200, { "content-type": T[path.extname(f)] || "application/octet-stream" }).end(fs.readFileSync(f)); }).listen(0);
  const b = await chromium.launch(), p = await b.newPage(); p.on("pageerror", (e) => console.log(e.message)); p.on("console", (m) => m.type() === "error" && console.log(m.text()));
  await p.goto(`http://127.0.0.1:${s.address().port}/x.html`); await p.waitForFunction("window.ok");
  await p.evaluate((c) => go(c), bg);
  for (const [n, w, h, v] of [["one", 1024, 1536, [0]], ["three", 1536, 1024, [0, 90, 180]]]) fs.writeFileSync(`${out}/${n}-${tag}.png`, Buffer.from((await p.evaluate(([w, h, v]) => shot(w, h, v, 1.95), [w, h, v])).split(",")[1], "base64"));
  await b.close(); s.close();
})();
