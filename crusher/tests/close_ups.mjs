// Draws figures side by side in three.js from the same cameras in the same light: one row per view, one column per file.
//   node crusher/tests/close_ups.mjs OUT.png [--size 480] [--views face,side,...] [--normals] original.glb now.glb new.glb
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url), args = process.argv.slice(2);
const take = (name, usual) => { const at = args.indexOf(name); return at < 0 ? usual : args.splice(at, 2)[1]; };
const size = Number(take("--size", 480)), wish = take("--views", ""), [out, ...files] = args;
// name: [turn in degrees, middle (x, y, z as parts of the height), half the height of the view, move, moment]
const VIEWS = {
  face: [0, [0, 0.9, 0], 0.115], turned: [40, [0, 0.9, 0], 0.115], side: [90, [0, 0.89, 0], 0.125], behind: [180, [0, 0.89, 0], 0.125],
  hand_left: [75, [0.268, 0.465, 0.025], 0.075], hand_right: [-75, [-0.268, 0.465, 0.025], 0.075], palm: [-105, [0.268, 0.465, 0.025], 0.075],
  collar_front: [0, [0, 0.8, 0], 0.075], collar_back: [180, [0, 0.81, 0], 0.075], eyes: [0, [0, 0.904, 0], 0.045],
  whole: [0, [0, 0.5, 0], 0.54], walk: [35, [0, 0.5, 0], 0.54, "walk", 0.25], walk_side: [90, [0, 0.5, 0], 0.54, "walk", 0.75], strike: [30, [0, 0.5, 0], 0.54, "strike", 0.45], shoes: [40, [0, 0.05, 0.02], 0.1],
};
const views = (wish ? wish.split(",") : Object.keys(VIEWS)).map((n) => [n, VIEWS[n]]), three = path.resolve(path.dirname(require.resolve("three")), "..");
const PAGE = `<!doctype html><style>body{margin:0}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module">
import * as THREE from "three"; import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"; import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
window.show = async (count, views, size) => {
  await MeshoptDecoder.ready; const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); gl.setSize(size * count, size * views.length); gl.setScissorTest(true); document.body.append(gl.domElement);
  let box;
  for (let f = 0; f < count; f++) {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/file/" + f), scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe5ec); scene.add(gltf.scene);
    gltf.scene.traverse((m) => { if (m.isMesh) m.frustumCulled = false; });
    const sun = new THREE.DirectionalLight(0xffffff, 2.2), fill = new THREE.DirectionalLight(0xffffff, 0.5); scene.add(sun, fill, new THREE.HemisphereLight(0xffffff, 0x9098a8, 1.5));
    if (!box) { box = new THREE.Box3().setFromObject(gltf.scene, true); }
    const tall = box.max.y - box.min.y, mixer = new THREE.AnimationMixer(gltf.scene);
    for (const [v, [, [turn, mid, half, move, at]]] of views.entries()) {
      mixer.stopAllAction(); if (move) { const clip = gltf.animations.find((a) => a.name === move); mixer.clipAction(clip).reset().play(); mixer.setTime(clip.duration * at); }
      const a = turn * Math.PI / 180, m = new THREE.Vector3(mid[0] * tall, box.min.y + mid[1] * tall, mid[2] * tall), h = half * tall, eye = new THREE.OrthographicCamera(-h, h, h, -h, 0.01, tall * 6);
      eye.position.set(m.x + Math.sin(a) * tall * 3, m.y, m.z + Math.cos(a) * tall * 3); eye.lookAt(m);
      sun.position.copy(eye.position).add(new THREE.Vector3(Math.cos(a) * tall * 2, tall * 3, -Math.sin(a) * tall * 2)); sun.target.position.copy(m); sun.target.updateMatrixWorld(); fill.position.copy(eye.position).add(new THREE.Vector3(-Math.cos(a) * tall * 3, 0, Math.sin(a) * tall * 3)); fill.target = sun.target;
      const y = (views.length - 1 - v) * size; gl.setViewport(f * size, y, size, size); gl.setScissor(f * size, y, size, size); gl.render(scene, eye);
    }
  }
}; window.ready = true;</script>`;
const server = http.createServer((ask, answer) => {
  const url = decodeURIComponent(ask.url.split("?")[0]);
  if (url === "/") return answer.setHeader("content-type", "text/html").end(PAGE);
  const file = url.startsWith("/file/") ? files[Number(url.slice(6))] : url.startsWith("/three/") ? path.join(three, path.normalize(url.slice(7))) : "";
  if (!file || !fs.existsSync(file)) return answer.writeHead(404).end();
  answer.setHeader("content-type", file.endsWith(".js") ? "text/javascript" : "application/octet-stream"); fs.createReadStream(file).pipe(answer);
}).listen(0, "127.0.0.1");
await new Promise((ok) => server.once("listening", ok));
const browser = await require("playwright").chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage({ viewport: { width: size * files.length, height: size * views.length } });
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|404/.test(m.text())) console.error("three.js says:", m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`); await page.waitForFunction("window.ready");
  await page.evaluate(([n, v, s]) => window.show(n, v, s), [files.length, views, size]); await page.screenshot({ path: out });
} finally { await browser.close(); server.close(); }
