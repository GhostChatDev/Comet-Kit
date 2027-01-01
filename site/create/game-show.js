// The small game on the page: the same files, spots, light and sky as in the Godot project. Arrow keys, WASD or a held finger walk; a tap strikes.
import * as THREE from "../vendor/three/three.bundle.min.js";
import { group } from "../things-view.js";
import { WORLD } from "./game-rules.js";
import { FROM, lightOf, LOOK_AT, ringOf, RINGS } from "./game-world.js";
import { figure } from "./moving-view.js";

const whole = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), UP = new THREE.Vector3(0, 1, 0), HOLD = 180, ROUND = 0.35;
const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
/** A sun of strength 1 in Godot is this much here: measured on the ground of the same farm in both. */
const SUN = Math.PI ** 2;
/** Chance that is the same every time. */
const chances = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** Everything that stands in the world: { scene, things, player, mixers, rings, sun }. */
async function build(world, redraw) {
  const scene = new THREE.Scene(), [sunny, strong, up, round, around, soft] = lightOf(world.mood, world.ground), sun = new THREE.DirectionalLight(sunny, strong * SUN), a = (up * Math.PI) / 180, b = (round * Math.PI) / 180;
  sun.userData.way = new THREE.Vector3(Math.sin(b) * Math.cos(a), Math.sin(a), Math.cos(b) * Math.cos(a)).multiplyScalar(40);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 90 }); sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 0.05; sun.castShadow = true;
  scene.background = new THREE.Color(world.top); scene.add(sun, sun.target, new THREE.AmbientLight(around, soft * Math.PI));
  const ground = new THREE.Color(world.ground), paint = (k) => new THREE.MeshStandardMaterial({ color: ground.clone().multiplyScalar(k), roughness: 1 }), floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), paint(1)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const rings = new THREE.Group(); scene.add(rings);
  await Promise.all(world.rings.map(async ({ bytes, size }, i) => {
    const { radius, high, low } = ringOf(i, size), map = new THREE.Texture(await createImageBitmap(new Blob([bytes], { type: "image/png" }), { imageOrientation: "flipY" }));
    // Seen from inside a picture would be the wrong way round, so it runs backwards.
    Object.assign(map, { flipY: false, colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, needsUpdate: true }); map.repeat.x = -RINGS.times;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, high, 64, 1, true, Math.PI), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, transparent: i > 0, depthWrite: !i })); ring.position.y = low + high / 2; ring.renderOrder = i - 10; rings.add(ring);
  }));
  const chance = chances(7), blade = new THREE.ConeGeometry(0.035, 0.2, 3), spots = new THREE.Object3D(), boxes = world.placed.filter((p) => p.role !== "player");
  for (const k of [0.84, 1.12]) { const many = new THREE.InstancedMesh(blade, paint(k), 1260); let n = 0; for (let i = 0; i < 420; i += 1) { const x = chance() * 52 - 26, z = chance() * 52 - 26; if (boxes.some((p) => outOf(p, x, z, 0.15))) continue; for (const lean of [-0.5, 0, 0.5]) { spots.position.set(x + lean * 0.09, 0.05, z); spots.rotation.set(0, 0, -lean); spots.scale.setScalar(0.6 + chance() * 0.5); spots.updateMatrix(); many.setMatrixAt(n, spots.matrix); n += 1; } } many.count = n; scene.add(many); }
  const things = await Promise.all(world.placed.map(async (p) => {
    const moving = p.role === "player" || p.role === "person", made = moving ? await figure(p.glb) : { group: group(whole(p.glb), redraw), clips: {} }, holder = new THREE.Group(), inside = made.group;
    inside.scale.setScalar(p.scale); inside.position.set(...p.middle.map((v) => -v * p.scale)); holder.add(inside); holder.position.set(p.at[0], 0, p.at[1]); holder.rotation.y = (p.turn * Math.PI) / 180;
    inside.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(holder);
    return { ...p, holder, clips: made.clips, mixer: moving ? new THREE.AnimationMixer(inside) : null, home: [...p.at], to: [...p.at], wait: 1 + chance() * 4 };
  }));
  return { scene, things, rings, sun, player: things.find((t) => t.role === "player") };
}
/** The way out of a thing's box for somebody at x, z; nothing when it is free there. */
function outOf({ at, turn, half }, x, z, room) {
  const a = (turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), dx = x - at[0], dz = z - at[1], u = c * dx - s * dz, v = s * dx + c * dz, i = half[0] + room - Math.abs(u), k = half[1] + room - Math.abs(v);
  if (i <= 0 || k <= 0) return null; const [p, q] = i < k ? [i * Math.sign(u), 0] : [0, k * Math.sign(v)]; return [c * p + s * q, -s * p + c * q];
}
function away({ scene }) { scene.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); }
const artist = (canvas) => { const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; return r; };
function look(made, camera, aspect, [x, z]) {
  // On a tall phone the camera stands further off, so that both sides of the world are seen.
  const k = Math.max(1, 1.25 / aspect); camera.aspect = aspect; camera.position.set(x + FROM[0], FROM[1] * k, z + FROM[2] * k); camera.lookAt(x, LOOK_AT, z); camera.updateProjectionMatrix();
  made.rings.position.set(x, 0, z); made.sun.position.set(x, 0, z - 4).add(made.sun.userData.way); made.sun.target.position.set(x, 0, z - 4);
}

/** { show(made), play(move), stop() } on a canvas. */
export function createGame(canvas) {
  const draw = artist(canvas), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, held = new Set(), ray = new THREE.Raycaster(), floor = new THREE.Plane(UP, 0), spot = new THREE.Vector3();
  let made = null, world = null, frame = 0, then = 0, clip = "", action = null, finger = null, since = 0, wish = 0, on = false;
  draw.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const play = (name) => { const p = made?.player, next = p?.clips[name]; if (!next) return; const now = p.mixer.clipAction(next); now.reset(); if (!["idle", "walk", "run"].includes(name)) now.setLoop(THREE.LoopOnce); if (action && action !== now) { action.fadeOut(0.12); now.fadeIn(0.12); } now.play(); action = now; clip = name; };
  const act = (name) => { if (!["idle", "walk", "run"].includes(clip) || !made?.player?.clips[name]) return; play(name); const sound = world.sounds.find((s) => s.when === name); if (sound) new Audio(URL.createObjectURL(new Blob([sound.wav], { type: "audio/wav" }))).play().catch(() => {}); };
  const eye = new THREE.Vector3(), here = () => made.player?.holder.position ?? eye; // without a player the camera itself goes
  function way() {
    let x = 0, z = 0; for (const k of held) { x += KEYS[k][0]; z += KEYS[k][1]; }
    if (finger && performance.now() - since > HOLD) { ray.setFromCamera(finger, camera); if (ray.ray.intersectPlane(floor, spot)) { const p = here(); if (Math.hypot(spot.x - p.x, spot.z - p.z) > 0.25) { x = spot.x - p.x; z = spot.z - p.z; } } }
    const l = Math.hypot(x, z); return l ? [x / l, z / l] : null;
  }
  const turnTo = (o, x, z, k) => { const d = Math.atan2(x, z) - o.rotation.y; o.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); };
  function live(dt) {
    const { player, things } = made, others = things.filter((t) => t !== player), me = player?.holder.position;
    if (player) {
      const to = way(); if (to && ["idle", "walk", "jump"].includes(clip)) { turnTo(player.holder, ...to, dt * 12); me.x += to[0] * world.walk * dt; me.z += to[1] * world.walk * dt; for (const t of others) { const out = outOf(t, me.x, me.z, ROUND); if (out) { me.x += out[0]; me.z += out[1]; } } const far = Math.hypot(me.x, me.z); if (far > WORLD) { me.x *= WORLD / far; me.z *= WORLD / far; } }
      const next = to ? "walk" : "idle"; if (["idle", "walk"].includes(clip) && clip !== next) play(next);
    }
    if (!player) { const to = way(); if (to) { eye.x += to[0] * 4 * dt; eye.z += to[1] * 4 * dt; eye.clampLength(0, WORLD); } }
    for (const t of others) {
      const p = t.holder.position;
      if (t.role === "person" && me && p.distanceTo(me) < 4) turnTo(t.holder, me.x - p.x, me.z - p.z, dt * 3);
      if (t.role !== "animal" || calm) continue;
      t.wait -= dt; const dx = t.to[0] - p.x, dz = t.to[1] - p.z, far = Math.hypot(dx, dz);
      if (far > 0.05) { turnTo(t.holder, dx, dz, dt * 4); const x = p.x + (dx / far) * 0.8 * dt, z = p.z + (dz / far) * 0.8 * dt; if (me && Math.hypot(x - me.x, z - me.z) < 1.2) t.to = [p.x, p.z]; else { p.set(x, Math.abs(Math.sin(performance.now() * 0.009)) * 0.07, z); t.at = [x, z]; } }
      else { p.y = Math.max(0, p.y - dt * 0.5); if (t.wait < 0) { t.wait = 3 + Math.random() * 5; const to = [t.home[0] + Math.random() * 4 - 2, t.home[1] + Math.random() * 3 - 1.5], room = Math.hypot(...t.half); if ([1, 2, 3, 4, 5].every((n) => others.every((o) => o === t || !outOf(o, p.x + ((to[0] - p.x) * n) / 5, p.z + ((to[1] - p.z) * n) / 5, room)))) t.to = to; } }
      t.turn = (t.holder.rotation.y * 180) / Math.PI;
    }
    for (const t of things) t.mixer?.update(dt);
  }
  const step = (now) => {
    frame = 0; if (!on || !made) return; const w = canvas.clientWidth, h = canvas.clientHeight, size = draw.getSize(new THREE.Vector2()), dt = Math.min(0.05, Math.max(0, (now - then) / 1000)); then = now;
    if (w && h) { if (size.x !== w || size.y !== h) draw.setSize(w, h, false); live(dt); const p = here(); look(made, camera, w / h, [p.x, p.z]); draw.render(made.scene, camera); }
    if (!document.hidden) again();
  };
  const again = () => { frame ||= requestAnimationFrame(step); };
  const at = (e) => { const r = canvas.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); }, end = (tap) => { if (finger && tap && performance.now() - since <= HOLD) act("strike"); finger = null; };
  document.addEventListener("visibilitychange", () => { then = performance.now(); again(); });
  canvas.addEventListener("keydown", (e) => { if (Object.hasOwn(KEYS, e.code)) { held.add(e.code); e.preventDefault(); } else if (e.code === "Space" || e.code === "KeyX") { act(e.code === "Space" ? "jump" : "strike"); e.preventDefault(); } });
  canvas.addEventListener("keyup", (e) => held.delete(e.code)); canvas.addEventListener("blur", () => { held.clear(); end(false); });
  canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); canvas.focus({ preventScroll: true }); finger = at(e); since = performance.now(); });
  canvas.addEventListener("pointermove", (e) => { if (finger) finger = at(e); }); canvas.addEventListener("pointerup", () => end(true)); canvas.addEventListener("pointercancel", () => end(false));
  return {
    play: act, stop() { on = false; held.clear(); finger = null; },
    async show(next) {
      const mine = ++wish, built = await build(next, again); if (mine !== wish) return away(built);
      if (made) away(made); made = built; world = next; on = true; clip = ""; action = null; for (const t of made.things) if (t.role === "person" && t.clips.idle) t.mixer.clipAction(t.clips.idle).play();
      made.player?.mixer.addEventListener("finished", () => play("idle")); play("idle"); then = performance.now(); again();
    },
    /** For the tests: where the player is and what is played. */
    get now() { const p = made?.player?.holder.position; return { at: p ? [p.x, p.z] : null, clip }; },
  };
}

let still = null;
/** Pictures of the world from the spots of `views` ([x, z] of the player), beside each other, as a canvas. */
export async function gamePicture(world, views, width, height) {
  still ??= artist(document.createElement("canvas")); still.setSize(width, height, false);
  const made = await build(world, () => {}), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400), out = Object.assign(document.createElement("canvas"), { width: width * views.length, height }), onto = out.getContext("2d");
  for (const t of made.things) if (t.clips.idle) { t.mixer.clipAction(t.clips.idle).play(); t.mixer.setTime(0.2); }
  await new Promise((go) => setTimeout(go, 150)); // the small pictures of the things load on their own
  views.forEach(([x, z], i) => { look(made, camera, width / height, [x, z]); still.render(made.scene, camera); onto.drawImage(still.domElement, i * width, 0); });
  away(made); return out;
}
