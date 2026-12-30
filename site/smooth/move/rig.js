// Turns the bones a recipe gives into bones a body can move with: knees, elbows, joints along
// tentacles, wings, capes and wisps, and two lid bones for each eye. The weights are worked out
// from where a point is, so skin and clothes over it bend alike.
import { sidesOf, lidFrame } from "../lid.js";
import { add, sub, scaled, dot, unit } from "./turn.js";

const { max, min, hypot, PI } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a || 1e-9))); return t * t * (3 - 2 * t); };

/** Each point's weights as a map from bone name to share. */
const opened = (mesh, names) => Array.from({ length: mesh.positions.length / 3 }, (_, v) => {
  const map = new Map();
  for (let k = 0; k < 4; k += 1) {
    const w = mesh.weights[v * 4 + k];
    if (w) map.set(names[mesh.joints[v * 4 + k]], (map.get(names[mesh.joints[v * 4 + k]]) || 0) + w);
  }
  return map;
});

const point = (mesh, v) => [mesh.positions[v * 3], mesh.positions[v * 3 + 1], mesh.positions[v * 3 + 2]];

/** Every point that rides on `bone`, with its share. */
function riders(work, bone) {
  const out = [];
  for (const m of work) m.maps.forEach((map, v) => { if (map.get(bone) > 0.4) out.push(point(m.mesh, v)); });
  return out;
}

/** Moves a share of `from` to `to`: `part(p)` says how much, 0 to 1, for a point. */
function split(work, from, to, part) {
  for (const m of work) {
    m.maps.forEach((map, v) => {
      const w = map.get(from);
      if (!w) return;
      const share = part(point(m.mesh, v));
      if (share <= 0) return;
      map.set(to, (map.get(to) || 0) + w * share);
      map.set(from, w * (1 - share));
    });
  }
}

/** A new bone between `upper` and `end`, and the weights beyond it: a knee or an elbow. */
function hinge(bones, work, upper, end, name, pole) {
  const a = bones.find((b) => b.name === upper), c = bones.find((b) => b.name === end);
  const long = hypot(...sub(c.at, a.at)), dir = unit(sub(c.at, a.at));
  const out = unit(sub(pole, scaled(dir, dot(pole, dir))));
  const at = add(add(a.at, scaled(sub(c.at, a.at), 0.5)), scaled(out, long * 0.1));
  bones.splice(bones.indexOf(c), 0, { name, parent: upper, at });
  c.parent = name;
  const soft = long * 0.22 + 0.015;
  split(work, upper, name, (p) => smooth(-soft, soft, dot(sub(p, at), dir)));
}

/** Joints along a long soft thing that hangs on one bone: `far(p)` says how far along a point is. */
function chain(bones, work, bone, count, far) {
  const root = bones.find((b) => b.name === bone), points = riders(work, bone);
  if (points.length < 12) return;
  const along = points.map((p) => [far(p, root.at), p]).sort((a, b) => a[0] - b[0]);
  const reach = along.at(-1)[0];
  if (!(reach > 0.08)) return;
  let last = bone;
  for (let i = 1; i < count; i += 1) {
    const cut = (reach * i) / count, soft = (reach / count) * 0.6;
    const near = along.filter(([d]) => Math.abs(d - cut) < soft);
    const at = near.length ? [0, 1, 2].map((k) => near.reduce((s, [, p]) => s + p[k], 0) / near.length) : along[Math.floor((along.length * i) / count)][1];
    const name = `${bone}_${i + 1}`;
    bones.push({ name, parent: last, at });
    split(work, last, name, (p) => smooth(cut - soft, cut + soft, far(p, root.at)));
    last = name;
  }
}

/** Two bones for each lid, turning about the ball's middle: the edge all the way, the fold half. */
function lids(recipe, bones, work) {
  const sides = sidesOf(recipe);
  if (!sides.length || !bones.some((b) => b.name === "head")) return [];
  const made = sides.map((s, i) => {
    const bone = { name: `lid_${i}`, half: `lid_half_${i}`, at: s.at, eye: s.eye, side: s.side, frame: lidFrame(s.eye, s.side) };
    bones.push({ name: bone.name, parent: "head", at: [...s.at] }, { name: bone.half, parent: "head", at: [...s.at] });
    return bone;
  });
  for (const m of work.filter((w) => w.mesh.name.endsWith(" lids"))) {
    m.maps.forEach((map, v) => {
      const p = point(m.mesh, v);
      const near = made.reduce((a, b) => (hypot(...sub(p, b.at)) < hypot(...sub(p, a.at)) ? b : a));
      const span = max(0.3, PI / 2 - ((near.eye.open ?? 32) * PI) / 180);
      const share = 1 - smooth(0.04, span * 0.95, near.frame.margin(...p));
      const [low, high, f] = share > 0.5 ? [near.half, near.name, share * 2 - 1] : ["head", near.half, share * 2];
      map.clear();
      map.set(low, 1 - f);
      map.set(high, f);
    });
  }
  return made.map(({ name, half, eye, side }) => ({ name, half, side, yaw: eye.yaw ?? 0, shut: (eye.open ?? 32) + 30 }));
}

/** Evens the weights of a soft mesh over its neighbours, so a shoulder or hip bends without a pinch. */
function even(m, rounds) {
  const { positions, indices } = m.mesh, ids = new Map(), at = [];
  for (let v = 0; v < positions.length / 3; v += 1) {
    const key = `${positions[v * 3].toFixed(4)},${positions[v * 3 + 1].toFixed(4)},${positions[v * 3 + 2].toFixed(4)}`;
    if (!ids.has(key)) ids.set(key, ids.size);
    at.push(ids.get(key));
  }
  const near = Array.from({ length: ids.size }, () => new Set());
  for (let f = 0; f < indices.length; f += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = at[indices[f + k]], b = at[indices[f + ((k + 1) % 3)]];
      if (a !== b) { near[a].add(b); near[b].add(a); }
    }
  }
  let maps = new Array(ids.size);
  at.forEach((id, v) => { maps[id] ??= m.maps[v]; });
  for (let r = 0; r < rounds; r += 1) {
    maps = maps.map((map, i) => {
      if (!near[i].size) return map;
      const out = new Map([...map].map(([k, w]) => [k, w * 0.4]));
      const share = 0.6 / near[i].size;
      for (const j of near[i]) for (const [k, w] of maps[j]) out.set(k, (out.get(k) || 0) + w * share);
      return out;
    });
  }
  m.maps = at.map((id) => maps[id]);
}

function closed(m, names) {
  const count = m.maps.length, joints = new Uint16Array(count * 4), weights = new Float32Array(count * 4);
  m.maps.forEach((map, v) => {
    const top = [...map].filter(([, w]) => w > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const all = top.reduce((s, [, w]) => s + w, 0);
    top.forEach(([name, w], k) => { joints[v * 4 + k] = names.indexOf(name); weights[v * 4 + k] = w / all; });
  });
  return { ...m.mesh, joints, weights };
}

const flat = (p, from) => hypot(p[0] - from[0], p[2] - from[2]);
const straight = (p, from) => hypot(...sub(p, from));

/** { meshes, bones, lids }: the same character, ready to move. */
export function rig(recipe, made) {
  const bones = made.bones.map((b) => ({ name: b.name, parent: b.parent, at: [...b.at] }));
  const names = made.bones.map((b) => b.name);
  const work = made.meshes.map((mesh) => ({ mesh, maps: opened(mesh, names) }));
  const soft = work.filter((w) => w.mesh.name !== "eyes" && !recipe.meshes?.[w.mesh.name]?.swept && !/ (lids|rim)$/.test(w.mesh.name));
  for (const m of soft) even(m, 4);
  const has = (n) => bones.some((b) => b.name === n);
  const child = (n, c) => bones.some((b) => b.name === c && b.parent === n);
  const four = recipe.plan === "four";
  for (const s of ["l", "r"]) {
    // A hind knee and a two legged knee point forward; the elbow of a front leg and of an arm back.
    if (child(`leg_${s}`, `foot_${s}`)) hinge(bones, work, `leg_${s}`, `foot_${s}`, `shin_${s}`, [0, 0, 1]);
    if (child(`arm_${s}`, `hand_${s}`)) hinge(bones, work, `arm_${s}`, `hand_${s}`, `forearm_${s}`, [0, 0, -1]);
    else if (four && has(`forearm_${s}`)) hinge(bones, work, `arm_${s}`, `forearm_${s}`, `elbow_${s}`, [0, 0, -1]);
    const root = bones.find((b) => b.name === `wing_${s}`);
    if (root && !child(`wing_${s}`, `hand_${s}`)) chain(bones, work, `wing_${s}`, 2, (p, from) => Math.abs(p[0] - from[0]));
  }
  for (let i = 1; i <= 8; i += 1) if (has(`arm${i}`)) chain(bones, work, `arm${i}`, 3, flat);
  if (has("tail1") && !has("tail2")) chain(bones, work, "tail1", recipe.plan === "ghost" ? 3 : 2, straight);
  if (has("cape")) chain(bones, work, "cape", 3, (p, from) => from[1] - p[1]);
  const eyes = lids(recipe, bones, work);
  const list = bones.map((b) => b.name);
  return { meshes: work.map((m) => closed(m, list)), bones, lids: eyes, height: made.height, triangles: made.triangles };
}
