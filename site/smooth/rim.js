// The beads laid round shells of armour: an even rim, one closed mesh for each host. A face has none.
import { sweep } from "./sweep.js";
import { isOwnMirror } from "./middle.js";
import { partSeam } from "./seams.js";
import { shadeMesh, colourOf } from "./paint.js";
import { slope } from "./tidy.js";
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

/** The bead meshes of a recipe: the edges of its shells of armour. */
export function rimMeshes(recipe, full, field) {
  const groups = new Map();
  const add = (mesh, look, one) => {
    const key = `${mesh}|${look}`;
    if (!groups.has(key)) groups.set(key, { mesh, look, list: [] });
    groups.get(key).list.push(one);
  };
  for (const part of recipe.parts.filter((p) => p.rim)) {
    const host = field.mesh(part.mesh), set = full.meshes?.[part.mesh] || {};
    const below = field.mesh(set.over).distance, lift = set.thick ?? 0.03;
    const under = (x, y, z) => below(x, y, z) - lift;
    const rgb = colourOf(full, part.rim.colour);
    // It sits a little in the shell: a seam, not a tube laid on top.
    const loop = partSeam(part, under, host.distance).map(({ at }) => {
      const g = slope(host.distance, ...at, 0.008), long = hypot(...g) || 1;
      return { at: at.map((c, k) => c - (g[k] / long) * part.rim.r * 0.35) };
    });
    // The field already knows which side each copy of the part is on.
    const [near, far] = host.bits.filter((b) => b.part === part.id).map((b) => Math.max(0, field.bones.findIndex((x) => x.name === b.bone)));
    const one = bead(field, host, loop, () => part.rim.r, () => rgb, near);
    add(part.mesh, host.look, one);
    if (part.mirror && !isOwnMirror(part)) add(part.mesh, host.look, mirrored(one, far));
  }
  return [...groups.values()].map((g) => joined(g.mesh, g.look, g.list));
}
