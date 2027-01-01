// Draws one person in every pose and direction, not as a picture but as facts for each spot:
// left half: colour number, light, openness. Right half: depth (two parts), place on the person.
import * as THREE from "/vendor/three/three.bundle.min.js";
import "/facet/moves-pixel.js";
import { bonesOf } from "/facet/hero.js";
import { PLACES, body } from "./body.js";
import { HELD, bowOf, flown } from "./bow.js";
import { fill } from "./joints.js";
import { SHEETS, VIEWS } from "./clips.js";
import { actionOf, beatsOf } from "./actions.js";
import { workOf } from "./work.js";
import { dropOf } from "./ground.js";
import { openFace } from "./heads.js";
import { eggOf, tossed } from "./egg.js";
import { SWINGS, cutOf } from "./cuts.js";
import { SHIFT, movesFor } from "./moves.js";

const TALL = 192, FINE = 4, NEAR = 2, FAR = 8;
const VERTEX = `#include <common>
attribute vec3 still; attribute vec4 what; attribute vec2 hang; attribute vec2 grain;
uniform vec4 cloth; varying vec4 is; varying vec3 faced; varying float deep; varying vec2 drawn; varying vec3 rest;
void main() {
  drawn = grain; rest = still;
  vec3 objectNormal = normal, transformed = position; // both already bent by joints.js
  if (hang.x > 0.0) {
    // Loose cloth turns about the line it hangs from, more towards the hem, and a ripple runs down it.
    float k = pow(hang.x, 1.35), a = cloth.x * k, s = cloth.y * k, l = max(0.0, hang.y - still.y);
    float ripple = sin(cloth.w * 6.2831853 - hang.x * 4.2 + still.x * 9.0) * cloth.z * k * 2.0;
    transformed += vec3(sin(s) * l, l * (2.0 - cos(a) - cos(s)), -sin(a) * l - ripple);
    objectNormal.y -= a * 0.35; objectNormal.x += cos(cloth.w * 6.2831853 - hang.x * 4.2 + still.x * 9.0) * cloth.z * k * 5.0;
  }
  is = what; faced = normalMatrix * objectNormal;
  #include <project_vertex>
  deep = -mvPosition.z;
  gl_Position.z -= what.y * 0.0019 * gl_Position.w; // a belt lies on top of the cloth it ties
}`;
const SUN = new THREE.Vector3(-0.45, 0.62, 0.64).normalize();
const FRAGMENT = `uniform float half2; uniform vec3 sun; varying vec4 is; varying vec3 faced; varying float deep; varying vec2 drawn; varying vec3 rest;
// Folds, creases, tufts and strands as a hand would draw them: long, few, and fast on the cloth because they follow its rest pose.
float hand() {
  float a = atan(rest.x, rest.z + 0.02), k = drawn.y;
  if (drawn.x > 4.5) return -0.34 * smoothstep(0.52, 0.8, k); // the gap beside each finger
  if (drawn.x > 3.5) { float s = sin(a * 21.0 + rest.y * 14.0 + 1.7 * sin(rest.y * 23.0 + a * 3.0)); return 0.085 * smoothstep(0.35, 0.95, s) - 0.12 * smoothstep(0.3, 0.95, -s); }
  if (drawn.x > 2.5) { float s = sin(a * 17.0 + 2.2 * sin(rest.y * 41.0 + a * 5.0)) * sin(rest.y * 58.0 + 2.0 * sin(a * 9.0)); return -0.2 * smoothstep(0.42, 0.85, s) + 0.05 * smoothstep(0.4, 0.8, -s); }
  if (drawn.x > 1.5) { float s = sin(rest.x * 34.0 + sign(rest.z) * 1.3 + 0.9 * sin(rest.y * 6.0 + rest.x * 5.0)); return k * (-0.15 * smoothstep(0.62, 0.95, s) + 0.07 * smoothstep(0.5, 0.95, -s)); }
  if (drawn.x > 0.5) { float s = sin(rest.y * 74.0 + rest.x * 31.0 * sign(rest.x) + 1.9 * sin(rest.x * 19.0 + rest.z * 27.0)); return k * (-0.17 * smoothstep(0.66, 0.96, s) + 0.06 * smoothstep(0.7, 0.97, -s)); }
  return 0.0;
}
void main() {
  if (half2 < 0.5) gl_FragColor = vec4((floor(is.x + 0.5) + 1.0) / 255.0, clamp(dot(normalize(faced), sun) * 0.5 + 0.5 + hand(), 0.0, 1.0), clamp(is.z, 0.0, 1.0), 1.0);
  else { float d = clamp((deep - ${NEAR}.0) / ${FAR - NEAR}.0, 0.0, 0.9999) * 255.0; gl_FragColor = vec4(floor(d) / 255.0, fract(d), (floor(is.w + 0.5) + 1.0) / 255.0, 1.0); }
}`;

const [key, group, sheet, only] = location.hash.slice(1).split("/"), views = only ? VIEWS.filter(([v]) => only.split(",").includes(v)) : VIEWS;
const from = { medieval: "/facet/cast-medieval.js", modern: "/facet/cast-modern.js", heroes: "/facet/cast.js" }[group];
const person = (await import(from)).CAST.find((c) => c.id === key).make();
const f = person.frame.head;
// The model's own eyes, brows, lips and lenses go: the face is drawn dot by dot later, at the height where its eyes were.
const inFace = (p, low, top, wide) => p.points.every(([x, y, z]) => Math.abs(x - f.at[0]) < wide * f.high && y > f.at[1] + low * f.high && y < f.at[1] + top * f.high && z > f.at[2] + 0.28 * f.high) && !p.faces.every((g) => /^skin$/.test(g.c));
const lids = person.pieces.filter((p) => inFace(p, 0.36, 0.56, 0.28)).flatMap((p) => p.points.map((q) => (q[1] - f.at[1]) / f.high)), EYE = lids.length ? (Math.min(...lids) + Math.max(...lids)) / 2 : 0.49;
const lips = person.pieces.filter((p) => inFace(p, 0.1, 0.23, 0.12) && !p.faces.some((g) => /hair/.test(g.c))), MOUTH = lips.length ? lips.flatMap((p) => p.points).reduce((s, q) => s + (q[1] - f.at[1]) / f.high, 0) / lips.flatMap((p) => p.points).length : 0.21;
if (person.palette.skin) person.pieces = person.pieces.filter((p) => !inFace(p, 0.36, 0.655, 0.34) && !lips.includes(p));
fill(person, bonesOf(person.frame));
// An apron lies on the skirt: a little in front of it at the hem, or the skirt shows through when it swings.
const overLegs = person.pieces.filter((p) => ["thigh_l", "thigh_r"].every((n) => p.bones.flat().some(([b]) => b === n))), lowest = (p, k) => Math.min(...p.points.map((q) => q[k]));
for (const p of overLegs) if (lowest(p, 2) > 0.05 && Math.max(...p.points.map((q) => q[1])) - lowest(p, 1) > 0.3 && overLegs.some((q) => lowest(q, 2) < -0.05)) p.points = p.points.map(([x, y, z]) => [x, y, z + 0.012 * Math.min(1, Math.max(0, (1 - y) / 0.25))]);
// Hair under a hood stays under it.
if (person.pieces.some((p) => p.bones.flat().some(([b]) => b === "head") && p.faces.some((g) => g.c === "cloak")))
  for (const p of person.pieces) if (p.faces.every((g) => /hair/.test(g.c))) p.points = p.points.map(([x, y, z]) => [f.at[0] + Math.max(-0.076, Math.min(0.076, x - f.at[0])), y, z]);
// What is held stays held in the new moves too.
const held = person.hold && (person.hold.walk || person.hold.idle);
if (held) for (const n of ["walk", "run", "jump", "hurt", "cheer", "fall"]) person.hold[n] ||= held;
movesFor(key, person.hold);
const edge = cutOf(key, person);
actionOf(key, held || {}, person);
person.hold = null; // it is in the moves now
const bow = key === "hunter" && bowOf(person), egg = key === "chef" && eggOf(person);
openFace(person, key); const work = workOf(key, person);
const one = body(person), drop = dropOf(person, one.hands, one.bones, one.cape, one.piece), scene = new THREE.Scene(), mixer = new THREE.AnimationMixer(one.group); scene.add(one.group); one.head.scale.setScalar(1.24);
const upright = one.mesh.geometry.getAttribute("normal").array.slice();
const FIST = person.pieces.map((p, n) => one.hands.has(n) && p.bones.flat().every(([b]) => /^(hand|index2?|middle2?|ring2?|little2?|thumb2?)_r$/.test(b)));
const uniforms = { half2: { value: 0 }, sun: { value: SUN }, cloth: { value: new THREE.Vector4() } };
one.mesh.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms });
const r = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true }); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 0); r.setPixelRatio(1); document.body.append(r.domElement);

let sweep = null; const SPARKS = ["smith"], posed = new Map(); // a pose is worked out once and then seen from all eight sides
const soles = ["l", "r"].map((s) => one.group.getObjectByName(`foot_${s}`)), ball = (foot) => { one.group.updateMatrixWorld(true); return one.group.worldToLocal(foot.localToWorld(new THREE.Vector3(0, -0.08, 0.1))); };
let stood, high0; // where the back foot, and the hips, stand before a move
/** Where the blade was on its way to this picture: [[its point, its inner end], ...], oldest first, as places beside the turned body. */
function sweepOf(move, from, to) {
  const hand = one.group.getObjectByName("hand_r"), keep = one.hips.position.clone(), first = one.bones.find((b) => b.name === "hand_r").at, out = [];
  for (let i = 0; i <= 14; i += 1) {
    mixer.setTime(move.duration * (from + (to - from) * i / 14) * 0.999); one.hips.position.copy(keep); one.group.updateMatrixWorld(true);
    const ends = [edge.tip, edge.base].map((v) => one.group.worldToLocal(hand.localToWorld(new THREE.Vector3(...v))));
    out.push(ends);
  }
  mixer.setTime(move.duration * to * 0.999); one.hips.position.copy(keep); return out;
}
function pose({ clip, frames, loop, cloth, at, hit }, i) {
  mixer.stopAllAction(); const move = one.clips[clip]; mixer.clipAction(move).play();
  const u = at ? at[i] : loop ? i / frames : i / (frames - 1); mixer.setTime(move.duration * u * (clip === "fall" ? 0.955 : 0.999)); // the table ends every move where it began: who fell stays down
  const c = cloth(u); uniforms.cloth.value.set(c.back, c.side, c.wave, c.turn);
  const known = posed.get(clip + i); if (known) { sweep = known.sweep; one.hips.position.copy(known.hips); one.again(known.skin); return; }
  const [aside, on] = SHIFT[clip]?.(u) || [0, 0]; one.hips.position.x += aside; one.hips.position.z += on;
  if (clip === "strike" || clip === "action") { // he steps into it: the back foot stays on its spot, the body goes forward
    const now = ball(soles[1]); mixer.setTime(0); stood = ball(soles[1]); mixer.setTime(move.duration * u * 0.999); one.hips.position.x += stood.x - now.x; one.hips.position.z += stood.z - now.z;
  }
  // The feet, or whoever lies down, rest on the ground; a jump and the flight between two running steps leave it.
  one.set(); one.hips.position.y -= one.low(clip === "fall");
  if (clip === "run") one.hips.position.y += 0.1 * Math.sin(Math.PI * Math.min(1, Math.max(0, ((u % 0.5) - 0.34) / 0.15))); // both feet are off the ground, once after each push
  if (clip === "cheer") one.hips.position.y += 0.27 * Math.max(0, -Math.cos(4 * Math.PI * u)) ** 2;
  if (clip === "jump") { // in the air the body flies its own curve, whatever the legs do below it
    const k = Math.min(1, Math.max(0, Math.min((u - 0.27) / 0.07, (0.76 - u) / 0.05))), fly = high0 + 0.05 + 0.4 * (1 - ((u - 0.51) / 0.25) ** 2);
    one.hips.position.y += (fly - one.hips.position.y) * k;
  }
  sweep = edge && (clip === "strike" || (clip === "action" && SWINGS.includes(key))) && hit && (i === hit - 1 || i === hit) ? sweepOf(move, edge.rush ? at[i - 1] : i === hit ? at[i - 1] + 0.31 * (u - at[i - 1]) : u - 0.7 * (u - at[i - 1]), u) : null;
  if (clip === "fall") { const k = Math.min(1, u / 0.75), e = k * k * (3 - 2 * k); one.hips.position.z += 0.62 * e; }
  const skin = one.set();
  if (clip === "fall") {
    one.group.updateMatrixWorld(true); const home = one.group.getWorldQuaternion(new THREE.Quaternion()).invert();
    drop(skin[0], skin[1], one.mesh.geometry.getAttribute("still").array, u, (s) => { const h = one.group.getObjectByName(`hand_${s}`); return { at: one.group.worldToLocal(h.getWorldPosition(new THREE.Vector3())).toArray(), q: home.clone().multiply(h.getWorldQuaternion(new THREE.Quaternion())).toArray() }; }, one.hips.position.z); one.again(skin);
  }
  if (work) { work(skin[0], skin[1], one.mesh.geometry.getAttribute("still").array, upright, one.piece, one.hips.position.toArray(), clip === "action"); one.again(skin); }
  if (edge?.fist && clip === "strike" && (i === hit || i === hit + 1)) { // the fist that hits is drawn larger
    one.group.updateMatrixWorld(true); const wrist = one.group.worldToLocal(one.group.getObjectByName("hand_r").getWorldPosition(new THREE.Vector3())).toArray();
    for (let n = 0; n < skin[0].length / 3; n += 1) if (FIST[one.piece(n)]) for (let k = 0; k < 3; k += 1) skin[0][n * 3 + k] = wrist[k] + (skin[0][n * 3 + k] - wrist[k]) * 1.25;
    one.again(skin);
  }
  if (egg && clip === "action") { egg(skin[0], one.mesh.geometry.getAttribute("still").array, tossed(u)); one.again(skin); }
  if (bow) {
    one.group.updateMatrixWorld(true); const hand = one.group.getObjectByName("hand_r"), arm = one.bones.find((b) => b.name === "hand_r").at.map((v, k) => v - one.bones.find((b) => b.name === "forearm_r").at[k]), long = Math.hypot(...arm);
    const fingers = one.group.worldToLocal(hand.localToWorld(new THREE.Vector3(...arm.map((v) => v / long * 0.1))));
    bow(skin[0], one.mesh.geometry.getAttribute("still").array, clip === "action" && u > HELD[0] && u < HELD[1] ? fingers.toArray() : null, clip === "action" ? flown(u) : null); one.again(skin);
  }
  if (high0 === undefined) high0 = one.hips.position.y;
  posed.set(clip + i, { sweep, skin, hips: one.hips.position.clone() });
}
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20); cam.position.set(0, 1.3, 5); cam.lookAt(0, 1.04, 0);
function frame(dot, w, h, ground) { // `ground`: how many dots from the top the feet stand
  cam.left = -w * dot / 2; cam.right = w * dot / 2; const o = new THREE.Vector3(0, 0, 0).applyMatrix4(cam.matrixWorldInverse).y;
  cam.top = o + ground * dot; cam.bottom = o - (h - ground) * dot; cam.updateProjectionMatrix();
}
cam.updateMatrixWorld(); one.group.updateMatrixWorld(true);
// First the height: the standing figure from the front is 192 dots tall.
pose(SHEETS.base[0], 0); one.group.updateMatrixWorld(true); r.setSize(500, 1000, false); frame(0.003, 500, 1000, 850); r.clear(); r.render(scene, cam);
const gl = r.getContext(), look = new Uint8Array(500 * 1000 * 4); gl.readPixels(0, 0, 500, 1000, gl.RGBA, gl.UNSIGNED_BYTE, look);
let low = 1000, high = 0; for (let i = 3; i < look.length; i += 4) if (look[i]) { const y = Math.floor(i / 2000); low = Math.min(low, y); high = Math.max(high, y); }
const dot = (high - low + 1) * 0.003 / TALL, W = 540, H = sheet === "more" ? 420 : 310, GROUND = H - 44;
r.setSize(W * FINE * 2, H * FINE, false); frame(dot, W, H, GROUND);

const rest = one.bones.find((b) => b.name === "head").at, v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const spot = (x, y, z) => { const v = one.head.localToWorld(v3(f.at[0] + x * f.high - rest[0], f.at[1] + y * f.high - rest[1], f.at[2] + z * f.high - rest[2])); const depth = -v.clone().applyMatrix4(cam.matrixWorldInverse).z; v.project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, (depth - NEAR) / (FAR - NEAR)]; };
const seen = (p) => { const v = one.group.localToWorld(p.clone()), depth = -v.clone().applyMatrix4(cam.matrixWorldInverse).z; v.project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, (depth - NEAR) / (FAR - NEAR)]; };
const ROWS = SHEETS[sheet].map((c) => { const c2 = c.clip === "strike" || c.clip === "action" ? { ...c, ...beatsOf(key, c.clip) } : c; return { ...c2, frames: c2.at?.length || c2.frames }; });
// How far he goes in one round: as far as a standing foot goes back under him.
const STRIDE = Object.fromEntries(["walk", "run"].filter((n) => sheet === (n === "walk" ? "base" : "more")).map((n) => { const m = one.clips[n], z = (u) => { mixer.stopAllAction(); mixer.clipAction(m).play(); mixer.setTime(m.duration * u); return ball(soles[0]).z; }, [a, b] = n === "walk" ? [0.1, 0.45] : [0.05, 0.33]; return [n, (z(a) - z(b)) / (b - a)]; }));
const rows = views.flatMap(([view, turn]) => ROWS.map((c) => ({ view, turn, ...c })));
window.facts = { w: W, h: H, fine: FINE, ground: GROUND, metres: (FAR - NEAR), dot, colours: one.colours, places: PLACES, palette: person.palette, rows: rows.map(({ view, clip, frames, ticks, hit, blink }) => ({ view, clip, frames, ticks: ticks || Array(frames).fill(Math.round(one.clips[clip].duration * 60 / frames)), hit, blink, stride: STRIDE[clip] && Math.round(STRIDE[clip] / dot) })) };
const clipOf = (row) => rows[row].clip;
/** One picture of one row: { png, face }. */
window.shoot = (row, i) => {
  one.group.rotation.y = rows[row].turn * Math.PI / 180; pose(rows[row], i); one.group.updateMatrixWorld(true); r.setScissorTest(false); r.clear();
  for (const k of [0, 1]) { uniforms.half2.value = k; r.setViewport(k * W * FINE, 0, W * FINE, H * FINE); r.setScissor(k * W * FINE, 0, W * FINE, H * FINE); r.setScissorTest(true); r.render(scene, cam); }
  const way = v3(0, 0, 1).applyQuaternion(one.head.getWorldQuaternion(new THREE.Quaternion())), up = v3(0, 1, 0).applyQuaternion(one.head.getWorldQuaternion(new THREE.Quaternion()));
  return { png: r.domElement.toDataURL("image/png"), face: { yaw: Math.atan2(way.x, way.z) * 180 / Math.PI, up: up.y, ahead: [way.x, way.y, way.z], eyes: [spot(0.15, EYE, 0.39), spot(-0.15, EYE, 0.39)], brow: spot(0, 0.6, 0.42), nose: spot(0, 0.35, 0.5), mouth: spot(0, MOUTH, 0.42), sweep: sweep?.map((two) => two.map(seen)) || undefined, lands: (sweep && rows[row].hit === i) || undefined, spot: (sweep && work && rows[row].hit === i && clipOf(row) === "action" && seen(v3(...work.spot)).map((v, k) => (k === 2 ? v - 0.02 : v))) || undefined, rush: (sweep && rows[row].clip === "strike" && edge.rush) || undefined, sparks: (sweep && rows[row].hit === i && rows[row].clip === "action" && SPARKS.includes(key)) || undefined } };
};
document.title = "ready";
