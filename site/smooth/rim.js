// The beads laid on those seams, so that no torn edge of the thinned mesh is ever seen: a lid's
// edge with its lash line, a clean lip, an even rim of armour. One closed mesh for each host.
import { sweep } from "./sweep.js";
import { eyeSeam, partSeam } from "./seams.js";
import { makeField } from "./field.js";
import { painter, shadeMesh, colourOf } from "./paint.js";
import { slope } from "./tidy.js";
import { shapeOf } from "./shapes.js";
import { normalsOf } from "./normals.js";

const { hypot } = Math;
const SIDES = 5;

/** One loop of seam points as a tube, coloured ring by ring and shaded like the skin under it. */
function bead(field, host, loop, radius, colour, joint) {
  const made = sweep({ shape: "path", balls: loop.map((s, i) => [...s.at, radius(s, i)]) });
  const centres = new Float32Array(loop.length * 3), out = new Float32Array(loop.length * 3), shade = new Float32Array(loop.length * 3).fill(1);
  loop.forEach((s, i) => {
    const g = slope(host.distance, ...s.at, 0.008), long = hypot(...g) || 1;
    centres.set(s.at, i * 3);
    out.set(g.map((v) => v / long), i * 3);
  });
  shadeMesh(field.scene, host, { positions: centres, normals: out }, shade);
  const rings = loop.map((s, i) => colour(s).map((c, k) => c * shade[i * 3 + k]));
  const colours = [], joints = [];
  for (let v = 0; v < made.positions.length / 3; v += 1) {
    const i = Math.floor(v / SIDES);
    colours.push(...rings[i]);
    joints.push(typeof joint === "number" ? joint : joint(i), 0, 0, 0);
  }
  return { positions: made.positions, indices: made.indices, colours, joints };
}

/** The other side's copy: mirrored, its triangles turned back to face out. */
const mirrored = (one, joint) => ({
  positions: one.positions.map((v, i) => (i % 3 ? v : -v)),
  indices: one.indices.map((v, i) => one.indices[i - (i % 3) + [0, 2, 1][i % 3]]),
  colours: one.colours,
  joints: one.joints.map((j, i) => (i % 4 ? 0 : joint)),
});

function volume({ positions: p, indices: t }) {
  let v = 0;
  for (let f = 0; f < t.length; f += 3) {
    const [a, b, c] = [t[f] * 3, t[f + 1] * 3, t[f + 2] * 3];
    v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c])
      + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return v;
}

function joined(name, look, list) {
  const positions = [], indices = [], colours = [], joints = [];
  for (const one of list) {
    const first = positions.length / 3, turned = volume(one) < 0;
    positions.push(...one.positions);
    colours.push(...one.colours);
    joints.push(...one.joints);
    for (let f = 0; f < one.indices.length; f += 3) {
      const [a, b, c] = [one.indices[f], one.indices[f + 1], one.indices[f + 2]];
      indices.push(first + a, first + (turned ? c : b), first + (turned ? b : c));
    }
  }
  const points = Float32Array.from(positions), weights = new Float32Array(joints.length);
  for (let v = 0; v < weights.length; v += 4) weights[v] = 1;
  return {
    name: `${name} rim`, look, positions: points, normals: normalsOf(points, indices), indices: Uint32Array.from(indices),
    colours: Float32Array.from(colours), joints: Uint16Array.from(joints), weights,
  };
}

/** The form of a mesh without one of its cuts. */
const uncut = (full, part) => makeField({ ...full, parts: full.parts.filter((p) => p.id !== part.id) }).mesh(part.mesh).distance;

/**
 * The skin just outside a rimmed cut takes the light of the skin without the cut: its own normals
 * tip into the hollow there, and long triangles carry that out as dark saw teeth above the lip.
 */
export function lipNormals(recipe, full, name, { positions, normals }) {
  for (const part of recipe.parts.filter((p) => p.rim && p.cut && p.mesh === name)) {
    const under = uncut(full, part), cut = shapeOf(part).distance;
    for (let v = 0; v < positions.length; v += 3) {
      const at = [positions[v], positions[v + 1], positions[v + 2]];
      if (Math.min(cut(...at), part.mirror ? cut(-at[0], at[1], at[2]) : 1) > 0.07 || Math.abs(under(...at)) > 0.004) continue;
      const g = slope(under, ...at, 0.008), long = hypot(...g) || 1;
      for (let k = 0; k < 3; k += 1) normals[v + k] = g[k] / long;
    }
  }
}

/** The bead meshes of a recipe: `recipe` as written, `full` with sockets and lids, `field` of it. */
export function rimMeshes(recipe, full, field) {
  const groups = new Map();
  const add = (mesh, look, one) => {
    const key = `${mesh}|${look}`;
    if (!groups.has(key)) groups.set(key, { mesh, look, list: [] });
    groups.get(key).list.push(one);
  };
  const jointOf = (bone, right) => Math.max(0, field.bones.findIndex((b) => b.name === (bone && field.side(bone, right))));
  for (const eye of recipe.eyes || []) {
    const host = field.mesh(eye.mesh), paint = painter(full, field, host);
    const lash = eye.lash === undefined ? null : colourOf(full, eye.lash);
    // With a lash the top of the bead is that colour; without, the lid's edge is only a little darker.
    const colour = (s) => {
      const skin = paint(...s.at).rgb;
      return lash ? skin.map((c, k) => c + (lash[k] - c) * s.up) : skin.map((c) => c * (1 - 0.35 * s.up));
    };
    const loop = eyeSeam(host.distance, eye);
    const one = bead(field, host, loop, (s) => eye.r * (0.05 + (lash ? 0.075 : 0.05) * s.up), colour, jointOf(eye.bone, false));
    add(eye.mesh, host.look, one);
    if (eye.mirror) add(eye.mesh, host.look, mirrored(one, jointOf(eye.bone, true)));
  }
  for (const part of recipe.parts.filter((p) => p.rim)) {
    const host = field.mesh(part.mesh), set = full.meshes?.[part.mesh] || {};
    let under;
    if (part.cut) under = uncut(full, part);
    else {
      const below = field.mesh(set.over).distance, lift = set.thick ?? 0.03;
      under = (x, y, z) => below(x, y, z) - lift;
    }
    const rgb = colourOf(full, part.rim.colour);
    // It sits a little in the skin: a lip or a seam, not a tube laid on top.
    const loop = partSeam(part, under, host.distance).map(({ at }) => {
      const g = slope(host.distance, ...at, 0.008), long = hypot(...g) || 1;
      return { at: at.map((c, k) => c - (g[k] / long) * part.rim.r * 0.35) };
    });
    const one = bead(field, host, loop, () => part.rim.r, () => rgb, jointOf(part.bone, part.at ? part.at[0] < 0 : false));
    add(part.mesh, host.look, one);
    if (part.mirror) add(part.mesh, host.look, mirrored(one, jointOf(part.bone, true)));
  }
  return [...groups.values()].map((g) => joined(g.mesh, g.look, g.list));
}
