// Opens GLB files in three.js, in a real browser, and draws each from eight sides.
//   NODE_PATH=folder/node_modules node crusher/tests/three_view.mjs OUT.png [--size 320] [--sides 8] [--flat] [--move walk@0.4] [--zoom 0.3@0.8] a.glb b.glb
// One row per file, all framed like the first. --flat: colours only, no light. Prints one JSON line per file; any error ends with code 1.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const take = (name, usual) => { const at = args.indexOf(name); return at < 0 ? usual : args.splice(at, 2)[1]; };
const flag = (name) => { const at = args.indexOf(name); return at >= 0 && !!args.splice(at, 1); };
const size = Number(take("--size", 320)), sides = Number(take("--sides", 8)), move = take("--move", ""), zoom = take("--zoom", ""), flat = flag("--flat");
const [out, ...files] = args;
if (!files.length) { console.error("Use: three_view.mjs OUT.png a.glb [b.glb ...]"); process.exit(2); }
const three = path.resolve(path.dirname(require.resolve("three")), "..");

const PAGE = `<!doctype html><style>body{margin:0;background:#fff}canvas{display:block}</style>
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
window.show = async (url, o) => {
  await MeshoptDecoder.ready;
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  gl.setPixelRatio(1); gl.setSize(o.size * o.sides, o.size); gl.setScissorTest(true); document.body.append(gl.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe5ec); scene.add(gltf.scene);
  const sun = new THREE.DirectionalLight(0xffffff, 2.2), sky = new THREE.HemisphereLight(0xffffff, 0x8890a0, 1.6); scene.add(sun, sky);
  let triangles = 0, meshes = 0; const pictures = [];
  gltf.scene.traverse((m) => { if (!m.isMesh) return; meshes++; m.frustumCulled = false;
    triangles += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
    const map = m.material.map; if (map) pictures.push(map.image.width + "x" + map.image.height);
    if (o.flat) m.material = new THREE.MeshBasicMaterial({ map, color: m.material.color, side: m.material.side }); });
  const own = new THREE.Box3().setFromObject(gltf.scene, true), box = window.frame ??= own, mid = box.getCenter(new THREE.Vector3()), tall = box.getSize(new THREE.Vector3()).length();
  if (o.move) { const [name, at] = o.move.split("@"), clip = gltf.animations.find((a) => a.name === name);
    if (!clip) throw Error("no move " + name); const mixer = new THREE.AnimationMixer(gltf.scene); mixer.clipAction(clip).play(); mixer.setTime(clip.duration * Number(at || 0.5)); }
  let half = tall / 2; if (o.zoom) { const [part, up] = o.zoom.split("@").map(Number); half *= part; mid.y = box.min.y + (box.max.y - box.min.y) * up; }
  const eye = new THREE.OrthographicCamera(-half, half, half, -half, tall / 50, tall * 4);
  for (let i = 0; i < o.sides; i++) { const a = i / o.sides * Math.PI * 2;
    eye.position.set(mid.x + Math.sin(a) * tall * 2, mid.y, mid.z + Math.cos(a) * tall * 2); eye.lookAt(mid);
    sun.position.copy(eye.position).add(new THREE.Vector3(Math.cos(a) * tall, tall * 2, -Math.sin(a) * tall)); sun.target.position.copy(mid); sun.target.updateMatrixWorld();
    gl.setViewport(i * o.size, 0, o.size, o.size); gl.setScissor(i * o.size, 0, o.size, o.size); gl.render(scene, eye); }
  return { triangles, meshes, pictures, moves: gltf.animations.map((a) => a.name), bones: gltf.parser.json.skins?.[0].joints.length ?? 0,
    size: [own.min.toArray(), own.max.toArray()].map((v) => v.map((x) => +x.toFixed(4))) };
};
window.ready = true;
</script>`;

const server = http.createServer((ask, answer) => {
  const url = decodeURIComponent(ask.url.split("?")[0]);
  if (url === "/") return answer.setHeader("content-type", "text/html").end(PAGE);
  const file = url.startsWith("/file/") ? files[Number(url.slice(6))] : url.startsWith("/three/") ? path.join(three, path.normalize(url.slice(7))) : "";
  if (!file || !fs.existsSync(file)) return answer.writeHead(404).end();
  answer.setHeader("content-type", file.endsWith(".js") ? "text/javascript" : "application/octet-stream"); fs.createReadStream(file).pipe(answer);
}).listen(0, "127.0.0.1");
await new Promise((ok) => server.once("listening", ok));
const browser = await require("playwright").chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width: size * sides, height: size * files.length } });
  page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/GL Driver|favicon|404/.test(m.text())) { bad++; console.error("three.js says:", m.text()); } });
  await page.goto(`http://127.0.0.1:${server.address().port}/`); await page.waitForFunction("window.ready");
  for (const [i, file] of files.entries()) {
    try { console.log(JSON.stringify({ file: path.basename(file), ...await page.evaluate(([u, o]) => window.show(u, o), [`/file/${i}`, { size, sides, move, zoom, flat }]) })); }
    catch (error) { bad++; console.error(`${file}: ${error.message.split("\n")[0]}`); }
  }
  await page.screenshot({ path: out });
} finally { await browser.close(); server.close(); }
process.exit(bad ? 1 : 0);
