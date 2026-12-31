// The meshes marked "swept": each part is built as its own clean solid, then mirrored if asked.
import { sweep } from "./sweep.js";
import { slab } from "./slab.js";
import { cap } from "./cap.js";
import { slope } from "./tidy.js";
import { normalsOf } from "./normals.js";
import { colourOf } from "./paint.js";

/** Six times the volume: under 0 means the triangles face inward. */
function volume(p, t) {
  let v = 0;
  for (let f = 0; f < t.length; f += 3) {
    const [a, b, c] = [t[f] * 3, t[f + 1] * 3, t[f + 2] * 3];
    v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c])
      + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return v;
}

function build(part, under) {
  if (part.shape === "sheet") return slab(part);
  if (part.shape === "lid") return cap(part);
  const normalAt = under && ((b) => {
    const g = slope(under.distance, b[0], b[1], b[2], 0.01);
    const long = Math.hypot(...g) || 1;
    return g.map((v) => v / long);
  });
  return sweep(part, normalAt);
}

/** { positions, indices, colours, joints, weights, normals } of one swept mesh, still unshaded. */
export function directMesh(recipe, field, name, most = Infinity) {
  const over = recipe.meshes[name].over;
  const under = over ? field.mesh(over) : null;
  const positions = [], indices = [], colours = [], joints = [];
  for (const part of recipe.parts.filter((p) => p.mesh === name)) {
    const made = build(part, under);
    if (volume(made.positions, made.indices) < 0) {
      for (let t = 0; t < made.indices.length; t += 3) [made.indices[t + 1], made.indices[t + 2]] = [made.indices[t + 2], made.indices[t + 1]];
    }
    const plain = colourOf(recipe, part.colour), front = made.inner && colourOf(recipe, part.inner);
    const bits = field.mesh(name).bits.filter((b) => b.part === part.id);
    for (const [k, bit] of bits.entries()) {
      const other = k === 1, first = positions.length / 3;
      const joint = Math.max(0, field.bones.findIndex((b) => b.name === bit.bone));
      for (let v = 0; v < made.positions.length; v += 3) {
        positions.push(other ? -made.positions[v] : made.positions[v], made.positions[v + 1], made.positions[v + 2]);
        colours.push(...(front && made.inner[v / 3] ? front : plain));
        joints.push(joint, 0, 0, 0);
      }
      // Too many triangles are refused here, before the rest is built and shaded.
      if ((indices.length + made.indices.length) / 3 > most) throw new Error(`This model needs more than ${most} triangles: use fewer or smaller parts.`);
      for (let t = 0; t < made.indices.length; t += 3) {
        const [a, b, c] = [made.indices[t], made.indices[t + 1], made.indices[t + 2]];
        indices.push(first + a, first + (other ? c : b), first + (other ? b : c));
      }
    }
  }
  const points = Float32Array.from(positions);
  const weights = new Float32Array(joints.length);
  for (let v = 0; v < weights.length; v += 4) weights[v] = 1;
  return {
    positions: points, normals: normalsOf(points, indices), indices: Uint32Array.from(indices),
    colours: Float32Array.from(colours), joints: Uint16Array.from(joints), weights,
  };
}
