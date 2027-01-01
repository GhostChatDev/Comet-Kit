// The page of the wanderer: the ready file (assets/likeness/wanderer.glb) on the stage of the library. Turn him, play his moves, save him.
import * as THREE from "./vendor/three/three.bundle.min.js";
import { readGlb } from "./glb-read.js";
import { createView } from "./library-view.js";

const byId = (id) => document.getElementById(id), say = (text) => { byId("said").textContent = text; };
const press = (name) => { for (const b of document.querySelectorAll("[data-move]")) b.setAttribute("aria-pressed", String(b.dataset.move === name)); };
const TURNS = { front: 0, side: -Math.PI / 2, back: Math.PI };

/** What the file holds, as the stage knows it: { group, clips, tall, once }. */
async function figureOf({ meshes, bones, moves }) {
  const group = new THREE.Group(), index = new Map(bones.map((b, i) => [b.name, i])), own = bones.map(({ name }) => Object.assign(new THREE.Bone(), { name }));
  bones.forEach((b, i) => { own[i].position.set(...b.own); (b.parent ? own[index.get(b.parent)] : group).add(own[i]); });
  group.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(own); let tall = 0;
  for (const m of meshes) {
    const g = new THREE.BufferGeometry(), map = new THREE.Texture(await createImageBitmap(new Blob([m.picture], { type: "image/png" })));
    for (const [name, list, size] of [["position", m.positions, 3], ["normal", m.normals, 3], ["uv", m.uv, 2], ["skinIndex", m.joints, 4], ["skinWeight", m.shares, 4]]) g.setAttribute(name, new THREE.BufferAttribute(list, size));
    g.setIndex(new THREE.BufferAttribute(m.index, 1));
    Object.assign(map, { flipY: false, colorSpace: THREE.SRGBColorSpace, anisotropy: 8, needsUpdate: true });
    const one = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ map, roughness: m.rough, metalness: 0 }));
    group.add(one); one.bind(skeleton, new THREE.Matrix4()); one.frustumCulled = false;
    for (let i = 1; i < m.positions.length; i += 3) tall = Math.max(tall, m.positions[i]);
  }
  const track = ({ bone, path, times, values }) => (path === "rotation" ? new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values) : new THREE.VectorKeyframeTrack(`${bone}.position`, times, values));
  return { group, tall, clips: Object.fromEntries(moves.map((m) => [m.name, new THREE.AnimationClip(m.name, -1, m.tracks.map(track))])), once: moves.filter((m) => !m.loop).map((m) => m.name) };
}

/** Daylight from above his right, as on his pictures. The lamps stay when he turns. */
function lamps(scene) { const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-2, 3, 4); scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xb9a890, 1.9)); }

const READY = "Drag to turn him. Two fingers, or the wheel, bring him closer.";
let file = null, view = null;
try {
  const answer = await fetch("./assets/likeness/wanderer.glb");
  if (!answer.ok) throw new Error("He could not be loaded. Please try again.");
  file = new Uint8Array(await answer.arrayBuffer()); byId("save").disabled = false;
  try { view = createView(byId("view"), { setup: lamps, rest: "stand", ended: () => press("stand") }); } catch { say("This browser can not show 3D. You can still save the file."); }
  if (view) { view.show(await figureOf(readGlb(file))); say(READY); }
} catch (error) { console.warn(error); say("He could not be loaded. Please check your connection and open the page again."); }

for (const b of document.querySelectorAll("[data-move]")) b.addEventListener("click", () => { press(b.dataset.move); view?.play(b.dataset.move); });
for (const b of document.querySelectorAll("[data-turn]")) b.addEventListener("click", () => view?.turnTo(TURNS[b.dataset.turn]));
byId("save").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([file], { type: "model/gltf-binary" })), link = Object.assign(document.createElement("a"), { href: url, download: "wanderer.glb" });
  link.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  say(`Saved wanderer.glb, ${(file.length / 1e6).toFixed(1)} MB. It opens in Godot.`);
});
