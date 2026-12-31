// Turns moves of the free mesh2motion library (its animations are CC0) into angles for our own joints:
//   node tools/borrow_moves.mjs MESH2MOTION_CLONE MESHOPT_DECODER.js > site/moves-borrowed-data.js
// Only for whoever wants to take in more moves; the pages and the game files need just the data it writes.
// The decoder is meshopt_decoder.module.js of the meshoptimizer package (MIT). Nothing of it is kept here.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { heroOf } from "../site/cast.js";
import { dress } from "../site/looks.js";
import { rigFor } from "../site/hero-sheet.js";
import { boxesOf, clearArms } from "./clear_arms.mjs";
import { plantedLeg } from "./plant_feet.mjs";
import { anglesOf, matrixIn, matrixOf, midway, onto, times, turned } from "../site/turns.js";

// Our name, their file, what a person reads, goes round?, pictures a second, part of it to take (0 to 1).
// (The last picture of "sword-regular-b" jumps back to its first, so it is left out.)
export const TAKEN = [
  ["calm", "idle-a", "Calm", true, 4], ["stroll", "walk", "Stroll", true, 10], ["jog", "jog", "Jog", true, 16], ["sprint", "sprint", "Sprint", true, 20],
  ["sneak", "walk-stealth", "Sneak", true, 10], ["slash", "sword-regular-a", "Slash", false, 24], ["slash_back", "sword-regular-b", "Slash back", false, 30, [0, 0.92]],
  ["heavy", "sword-attack", "Heavy blow", false, 30], ["block", "sword-block", "Block", false, 10], ["punch", "punch-cross", "Punch"], ["kick", "kick-front", "Kick", false, 20],
  ["throw", "overhandthrow", "Throw"], ["hit", "hit-chest", "Hit", false, 20], ["wave", "greeting", "Wave", false, 10, [0.05, 0.75]], ["cheer", "victory", "Cheer"],
  ["dance", "dance-charleston", "Dance", false, 20], ["pick_up", "pick-up", "Pick up", false, 9],
];
// Our joint: its parent, their bone, and where their limb goes on to (it hangs straight down on our heroes).
const ACROSS = { slash_back: 0.4, heavy: 0.4, throw: 0.4, dance: 0.4, kick: 0.4 }; // the arm crosses the chest: it may leave its way further
const SETTLE = 0.16, BACK = 0.32; // seconds given to a move that is played once: to leave the stand before it, and to go back after it
const JOINTS = { hips: ["", "pelvis"], chest: ["hips", "spine_03"], head: ["chest", "head"] };
for (const s of ["l", "r"]) Object.assign(JOINTS, {
  [`arm_${s}`]: ["chest", `upperarm_${s}`, `lowerarm_${s}`], [`fore_${s}`]: [`arm_${s}`, `lowerarm_${s}`, `hand_${s}`], [`hand_${s}`]: [`fore_${s}`, `hand_${s}`, `middle_01_${s}`],
  [`leg_${s}`]: ["", `thigh_${s}`, `calf_${s}`], [`shin_${s}`]: [`leg_${s}`, `calf_${s}`, `foot_${s}`], [`boot_${s}`]: [`shin_${s}`, `foot_${s}`],
});

// Their body is a grown person's, ours is stocky with a big head: it bends and turns less, or the face looks
// at the floor and the back at the player. [how much of the bend, how much of the turn] stays.
// The arms turn with the chest and point as high as before; the legs stay as they were.
const KEEP = { hips: [0.6, 0.6], chest: [0.55, 0.6], head: [0.35, 0.45] };


const flip = (m) => [0, 1, 2].map((r) => m.map((row) => row[r]));

/** The skeleton in this file: at(t) = { bone: { m, p } } in the world; at(null) is how it rests. */
async function skeletonOf(file, decoder) {
  const all = fs.readFileSync(file), long = all.readUInt32LE(12), json = JSON.parse(all.subarray(20, 20 + long)), body = all.subarray(28 + long);
  await decoder.ready;
  const views = json.bufferViews.map((view) => {
    const packed = view.extensions?.EXT_meshopt_compression;
    if (!packed) return body.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
    const out = new Uint8Array(packed.count * packed.byteStride);
    decoder.decodeGltfBuffer(out, packed.count, packed.byteStride, body.subarray(packed.byteOffset || 0, (packed.byteOffset || 0) + packed.byteLength), packed.mode, packed.filter);
    return out;
  });
  const read = (n) => {
    const a = json.accessors[n], width = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], bytes = views[a.bufferView], small = { 5120: [Int8Array, 127], 5122: [Int16Array, 32767] }[a.componentType];
    const [Kind, most] = small || [Float32Array, 1], size = Kind.BYTES_PER_ELEMENT, stride = json.bufferViews[a.bufferView].byteStride || width * size;
    return Array.from({ length: a.count }, (_, i) => Array.from(new Kind(bytes.slice((a.byteOffset || 0) + i * stride, (a.byteOffset || 0) + i * stride + width * size).buffer), (v) => v / most));
  };
  const parent = {}, clip = json.animations[0];
  json.nodes.forEach((n, i) => (n.children || []).forEach((c) => { parent[c] = i; }));
  const tracks = clip.channels.map((c) => ({ ...c.target, time: read(clip.samplers[c.sampler].input).flat(), value: read(clip.samplers[c.sampler].output) }));
  const at = (t) => {
    const own = json.nodes.map((n) => ({ rotation: n.rotation || [0, 0, 0, 1], translation: n.translation || [0, 0, 0] })), done = {};
    if (t !== null) for (const { node, path: what, time, value } of tracks) {
      if (what === "scale") continue;
      const next = Math.max(1, time.findIndex((v) => v >= t)), k = time[next] === undefined ? 0 : Math.min(1, Math.max(0, (t - time[next - 1]) / (time[next] - time[next - 1])));
      const a = value[next - 1], b = value[next] ?? a, way = what === "rotation" && a.reduce((s, v, i) => s + v * b[i], 0) < 0 ? -1 : 1;
      const mixed = a.map((v, i) => v * (1 - k) + way * b[i] * k), size = what === "rotation" ? Math.hypot(...mixed) : 1;
      own[node][what] = mixed.map((v) => v / size);
    }
    const world = (i) => {
      if (done[i]) return done[i];
      const m = matrixOf(own[i].rotation), p = own[i].translation, up = parent[i] === undefined ? null : world(parent[i]);
      return (done[i] = up ? { m: times(up.m, m), p: turned(up.m, p).map((v, k) => v + up.p[k]) } : { m, p });
    };
    return Object.fromEntries(json.nodes.map((n, i) => [n.name, world(i)]));
  };
  return { at, seconds: Math.max(...tracks.map((k) => k.time.at(-1))) };
}

/** One of their moves as whole degrees for our joints: { seconds, up: [...], angles: { joint: [[fwd, ry, rz], ...] } }. */
export async function borrowed(file, decoder, { part: [from, to] = [0, 1], perSecond = 14, loop = false, ease = 1, bodies }) {
  const { at, seconds } = await skeletonOf(file, decoder), rest = at(null), unit = (v) => v.map((n) => n / Math.hypot(...v));
  const align = Object.fromEntries(Object.entries(JOINTS).map(([name, [, bone, next]]) => [name,
    next ? onto([0, -1, 0], unit(rest[next].p.map((v, i) => v - rest[bone].p[i]))) : [[1, 0, 0], [0, 1, 0], [0, 0, 1]]]));
  // Heights and ways in cells of our own leg. Low is the lower of ball and heel; the hips are the middle of both.
  const rig = bodies[0].rig, leg = rig.joints.find((j) => j.name === "leg_l").pivot[1], hipsOf = (pose) => pose.thigh_l.p.map((v, i) => (v + pose.thigh_r.p[i]) / 2);
  const size = leg / hipsOf(rest)[1], low = (pose, s) => Math.max(0, Math.min(...["ball", "foot"].map((b) => pose[`${b}_${s}`].p[1] - rest[`${b}_${s}`].p[1])));
  const long = seconds * (to - from) + (loop ? 0 : SETTLE + BACK), frames = Math.max(6, Math.round(long * perSecond)), wait = loop ? 0 : SETTLE, up = [], shift = [], angles = {};
  for (let f = 0; f <= frames; f += 1) {
    const pose = at(Math.min(seconds * to, Math.max(seconds * from, seconds * from + (f / frames) * long - wait))), world = {};
    const hips = hipsOf(pose), rested = hipsOf(rest);
    up.push(Math.min(low(pose, "l"), low(pose, "r")) * size);
    shift.push([hips[0] - rested[0], hips[2] - rested[2]].map((v) => v * size));
    const less = {}; // how far each part of the trunk was turned back
    for (const [name, [parent, bone]] of Object.entries(JOINTS)) {
      const true_ = times(times(pose[bone].m, flip(rest[bone].m)), align[name]);
      if (KEEP[name]) {
        const [fwd, ry, rz] = anglesOf(true_), [bend, turn] = KEEP[name];
        world[name] = matrixIn([fwd * bend, ry * turn, rz * bend]);
        less[name] = matrixIn([0, ry * (turn - 1), 0]);
      } else world[name] = /^(arm|fore|hand)/.test(name) ? times(less.chest, true_) : true_;
      (angles[name] ||= []).push(anglesOf(parent ? times(flip(world[parent]), world[name]) : world[name]));
    }
    for (const s of ["l", "r"]) {
      const foot = pose[`foot_${s}`].p.map((v, i) => (v - hips[i] - (i === 1 ? 0 : rest[`foot_${s}`].p[i] - rested[i])) * size);
      const planted = plantedLeg(rig, s, { leg: world[`leg_${s}`], shin: world[`shin_${s}`], boot: world[`boot_${s}`] }, [foot[0], low(pose, s) * size - hips[1] * size, foot[2]]);
      for (const [name, a] of Object.entries(planted)) angles[name][f] = [a.fwd, a.ry, a.rz];
    }
  }
  // A move that is played once comes out of the hero's own stand and goes back to it, before the arms are cleared.
  if (!loop) for (let f = 0; f <= frames; f += 1) {
    const near = Math.min(1, (f / frames) * long / SETTLE, (1 - f / frames) * long / BACK), own = near * near * (3 - 2 * near);
    for (const list of Object.values(angles)) list[f] = midway([0, 0, 0], list[f], own);
    up[f] *= own;
    shift[f] = shift[f].map((v) => v * own);
  }
  const clear = Object.fromEntries(Object.entries(clearArms(angles, bodies, loop, ease)).map(([name, list]) => [name, list.map((a) => a.map(Math.round))]));
  // In a move that goes round, the hips sway about their own middle.
  const middle = [0, 1].map((i) => (loop ? shift.slice(1).reduce((sum, v) => sum + v[i], 0) / frames : 0)), tenth = (v) => Math.round(v * 10) / 10;
  return { seconds: Math.round(long * 100) / 100, frames, up: up.map(tenth), shift: shift.map((v) => v.map((n, i) => tenth(n - middle[i]))), angles: clear };
}

async function main([clone, decoderFile]) {
  if (!clone || !decoderFile) throw new Error("Give the folder of a mesh2motion clone and the file meshopt_decoder.module.js.");
  const { MeshoptDecoder } = await import(pathToFileURL(path.resolve(decoderFile)));
  const lines = [], bodies = ["knight", "wizard", "robot"].map((words) => dress(heroOf(words), "blocks")).map((drawn) => ({ rig: rigFor(drawn), boxes: boxesOf(drawn, rigFor(drawn)) }));
  for (const [id, theirs, label, loop = false, perSecond, part] of TAKEN) {
    const move = await borrowed(path.join(clone, "static/assets/human/animations", `${theirs}.glb`), MeshoptDecoder, { part, perSecond, loop, bodies, ease: ACROSS[id] });
    lines.push(`  ${id}: ${JSON.stringify({ label, loop, ...move })},`);
  }
  console.log(`// Moves by the mesh2motion project (https://github.com/Mesh2Motion/mesh2motion-app), given to everyone under CC0 1.0.
// Written by tools/borrow_moves.mjs, not by hand: whole degrees [forward, turn, lean] for each of our joints
// in every picture, "up" = how high the lower foot is and "shift" = how far the hips are to the side and to the front, in cells.
export const BORROWED = {
${lines.join("\n")}
};`);
}
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) await main(process.argv.slice(2));
