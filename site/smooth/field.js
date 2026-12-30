// The distance from a point to each mesh of a recipe: shapes melted together, cut, mirrored,
// and shells that lie over another mesh (clothes, armour, the iris on an eye).
import { shapeOf, boxSquared } from "./shapes.js";
import { isOwnMirror } from "./middle.js";
import { noMeter, weightOf } from "./limits.js";

const { max, min, abs } = Math;
export const join = (a, b, k) => {
  const h = k > 0 ? max(k - abs(a - b), 0) / k : 0;
  return min(a, b) - h * h * k * 0.25;
};

/** Bones with each mirrored one as a left (+x) and a right one. */
export function bonesOf(recipe) {
  const list = recipe.bones || [];
  const mirrored = new Set(list.filter((b) => b.mirror).map((b) => b.name));
  const side = (name, right) => (mirrored.has(name) ? `${name}_${right ? "r" : "l"}` : name);
  const bones = list.flatMap((b) => (b.mirror ? [false, true] : [b.at[0] < 0]).map((right) => ({
    name: side(b.name, right), parent: b.parent ? side(b.parent, right) : undefined,
    // A mirrored bone has its left at +x, on whichever side it was written.
    at: b.mirror ? [right ? -abs(b.at[0]) : abs(b.at[0]), b.at[1], b.at[2]] : [...b.at],
  })));
  return { bones, side };
}

function bitsOf(recipe, mesh, side) {
  return (recipe.parts || []).filter((p) => p.mesh === mesh).flatMap((part) => {
    const { distance, box, thin } = shapeOf(part);
    const one = { distance, box, thin, weight: weightOf(part), part: part.id, blend: part.blend || 0, cut: !!part.cut, colour: part.colour, rim: !!part.rim };
    const right = box[0] + box[3] < 0;
    const bone = part.bone && side(part.bone, right);
    if (!part.mirror || isOwnMirror(part)) return [{ ...one, bone }];
    const other = {
      ...one, distance: (x, y, z) => distance(-x, y, z), box: [-box[3], box[1], box[2], -box[0], box[4], box[5]],
    };
    return [{ ...one, bone }, { ...other, bone: part.bone && side(part.bone, !right) }];
  });
}

/** The box around the parts that add to a mesh, with room for the melting. */
function boxOf(bits) {
  const full = bits.filter((b) => !b.cut);
  const room = max(0, ...full.map((b) => b.blend)) / 4;
  return [0, 1, 2, 3, 4, 5].map((i) => (i < 3
    ? min(...full.map((b) => b.box[i])) - room : max(...full.map((b) => b.box[i])) + room));
}

/** `meter` counts the work done, and stops it: see limits.js. */
export function makeField(recipe, meter = noMeter()) {
  const { bones, side } = bonesOf(recipe);
  const names = [...new Set((recipe.parts || []).map((p) => p.mesh))];
  const meshes = new Map();
  const build = (name) => {
    if (meshes.has(name)) return meshes.get(name);
    const set = recipe.meshes?.[name] || {};
    const bits = bitsOf(recipe, name, side);
    const under = set.over ? build(set.over) : null;
    const lift = set.thick ?? 0.03, sink = set.sink ?? 0.05;
    const read = (skip) => (x, y, z) => {
      let d = 1e9, work = 1;
      for (const bit of bits) {
        // A part whose box is farther than this cannot change the answer.
        const reach = bit.cut ? bit.blend - d : d + bit.blend;
        const far = skip ? boxSquared(bit.box, x, y, z) : 0;
        if (far > 0 && (reach <= 0 || far >= reach * reach)) continue;
        work += bit.weight;
        const e = bit.distance(x, y, z);
        d = bit.cut ? -join(-d, e, bit.blend) : join(d, e, bit.blend);
      }
      meter.spend(work);
      if (!under) return d;
      const skin = under.distance(x, y, z);
      return max(d, skin - lift, -(skin + sink));
    };
    const own = boxOf(bits);
    // A shell is no bigger than what it lies over, plus its thickness.
    const box = under ? own.map((v, i) => (i < 3 ? max(v, under.box[i] - lift) : min(v, under.box[i] + lift))) : own;
    const thin = min(under ? lift + sink : 1e9, ...bits.filter((b) => !b.cut && b.thin).map((b) => b.thin));
    // Many parts melted one after another can grow by a whole blend, past the box.
    const room = max(0, ...bits.filter((b) => !b.cut).map((b) => b.blend));
    const mesh = {
      name, bits, box, thin, room, swept: !!set.swept, shell: !!under, look: set.look || "skin", fine: set.fine || 1, shade: set.shade ?? 1,
      distance: read(true), slow: read(false),
    };
    meshes.set(name, mesh);
    return mesh;
  };
  names.forEach(build);
  return {
    names, bones, side,
    mesh: (name) => meshes.get(name),
    // What casts shade: a swept mesh is left out, for its field is only near its true form.
    scene: (x, y, z) => names.reduce((d, name) => (meshes.get(name).swept ? d : min(d, meshes.get(name).distance(x, y, z))), 1e9),
  };
}
