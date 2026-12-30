// The bones in a pose, and the skin that follows them. A pose is
// { turn: { bone: quaternion }, shift: { bone: [x, y, z] }, grow: { bone: [x, y, z] } }.
// At rest no bone is turned, so a turn is given in its parent's own directions.
import { add, sub, times, turned, IDENTITY } from "./turn.js";

const ONE = [1, 1, 1], ZERO = [0, 0, 0];

/** Bones with parents before their children. */
export function ordered(bones) {
  const by = new Map(bones.map((b) => [b.name, b])), done = new Set(), out = [];
  const put = (b) => {
    if (done.has(b.name)) return;
    done.add(b.name);
    if (by.has(b.parent)) put(by.get(b.parent));
    out.push(b);
  };
  bones.forEach(put);
  return out;
}

/** For each bone name: where its joint is (`at`), its turn and size in the world, and its rest place. */
export function place(bones, pose = {}) {
  const out = new Map(), rest = new Map(bones.map((b) => [b.name, b.at]));
  for (const b of ordered(bones)) {
    const up = out.get(b.parent);
    const local = add(sub(b.at, rest.get(b.parent) ?? ZERO), pose.shift?.[b.name] ?? ZERO);
    const turn = pose.turn?.[b.name] ?? IDENTITY, grow = pose.grow?.[b.name] ?? ONE;
    const size = up ? up.size.map((v, i) => v * grow[i]) : [...grow];
    const at = up ? add(up.at, turned(up.turn, local.map((v, i) => v * up.size[i]))) : local;
    out.set(b.name, { at, turn: up ? times(up.turn, turn) : turn, size, rest: b.at });
  }
  return out;
}

/** Where a point that rests at `p` goes when it rides wholly on the placed bone. */
export const carried = (bone, p) => add(bone.at, turned(bone.turn, [0, 1, 2].map((i) => (p[i] - bone.rest[i]) * bone.size[i])));

/** The positions of a mesh in a pose. `every` picks each n-th point only. */
export function skinned(mesh, bones, placed, every = 1) {
  const count = mesh.positions.length / 3, out = new Float32Array(Math.ceil(count / every) * 3);
  const list = bones.map((b) => placed.get(b.name));
  for (let v = 0, n = 0; v < count; v += every, n += 3) {
    const p = [mesh.positions[v * 3], mesh.positions[v * 3 + 1], mesh.positions[v * 3 + 2]];
    for (let k = 0; k < 4; k += 1) {
      const w = mesh.weights[v * 4 + k];
      if (!w) continue;
      const q = carried(list[mesh.joints[v * 4 + k]], p);
      out[n] += q[0] * w;
      out[n + 1] += q[1] * w;
      out[n + 2] += q[2] * w;
    }
  }
  return out;
}
