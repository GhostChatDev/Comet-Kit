// A recipe being put together. Parts are added one by one, and the body so far can be asked where
// its surface is, so that each new part is placed on the body it is really given.
import { makeField } from "../field.js";

const { hypot, max, min } = Math;
export const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
export const round3 = (v) => (Array.isArray(v) ? v.map(round3) : typeof v === "number" ? Math.round(v * 1000) / 1000 : v);

/** A closed outline with its corners rounded away: more points on a smooth line through those given. */
export function rounded(points, total = 22) {
  return [...Array(total).keys()].map((i) => {
    const at = (i / total) * points.length, n = Math.floor(at), t = at - n;
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[(n + k + points.length) % points.length]);
    return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
  });
}

/** A source frame: numbers written for one head or body, moved and sized to fit this one. */
export function frame(at, k, from = [0, 0, 0]) {
  const p = (x, y, z) => [at[0] + (x - from[0]) * k, at[1] + (y - from[1]) * k, at[2] + (z - from[2]) * k];
  return Object.assign(p, { k, all: (points) => points.map((q) => p(...q)), len: (v) => (Array.isArray(v) ? v.map((c) => c * k) : v * k) });
}

export function makeBuilder(name, height) {
  const recipe = { smooth: 1, name, height, plan: "biped", colours: {}, meshes: { body: { fine: 1.8, shade: 0.3 } }, bones: [], parts: [], paint: [], eyes: [], mouths: [] };
  const ids = new Map();
  const fields = new Map();
  const b = {
    recipe,
    bone(name, parent, at, mirror) {
      if (recipe.bones.some((x) => x.name === name)) return name;
      recipe.bones.push({ name, ...(parent ? { parent } : {}), at: round3(at), ...(mirror ? { mirror: true } : {}) });
      return name;
    },
    has: (bone) => recipe.bones.some((x) => x.name === bone),
    /** While this is set, what is made floats on purpose: its meshes are named so. */
    afloat: false,
    mesh(name, set = {}) {
      recipe.meshes[b.afloat ? `${name} afloat` : name] ??= set;
      return name;
    },
    /** One part: `data` holds the shape's own words; `o` the mesh, bone, blend, mirror, cut. */
    part(id, shape, data, colour, o = {}) {
      const n = (ids.get(id) || 0) + 1;
      ids.set(id, n);
      const { mesh: on = "body", ...rest } = o;
      const mesh = b.afloat ? `${on} afloat` : on;
      const part = { id: n > 1 ? `${id} ${n}` : id, mesh, shape, ...rest, ...(colour === undefined ? {} : { colour }) };
      for (const [key, value] of Object.entries(data)) part[key] = key === "ribs" || key === "inner" ? value : round3(value);
      recipe.parts.push(part);
      fields.delete(mesh);
      fields.delete("torso");
      return part;
    },
    ball: (id, at, size, colour, o) => b.part(id, "ball", { at, size: Array.isArray(size) ? size : [size, size, size] }, colour, o),
    limb: (id, from, to, r, colour, o) => b.part(id, "limb", { from, to, r }, colour, o),
    cone: (id, from, to, r, colour, o) => b.part(id, "cone", { from, to, r }, colour, o),
    curve: (id, points, r, colour, o) => b.part(id, "curve", { points, r }, colour, o),
    paint(colour, shape, data, o = {}) {
      const one = { mesh: o.mesh || "body", colour, shape, soft: o.soft ?? 0.006 };
      for (const [key, value] of Object.entries(data)) one[key] = round3(value);
      for (const key of ["mirror", "strength", "dent"]) if (o[key] !== undefined) one[key] = o[key];
      if (recipe.paint.length < 100) recipe.paint.push(one);
    },
    dot: (colour, at, size, o) => b.paint(colour, "ball", { at, size: Array.isArray(size) ? size : [size, size, size] }, o),
    stroke: (colour, points, r, o) => b.paint(colour, "curve", { points, r }, o),
    /** The distance to a mesh as it is now. */
    field(mesh = "body") {
      if (!fields.has(mesh)) {
        // "torso" is the skin with whatever is worn close on it: what a cape or a bag lies on.
        const names = mesh === "torso" ? ["body", "suit", "armour", "vest"] : [mesh];
        const all = names.filter((n) => recipe.parts.some((p) => p.mesh === n));
        const made = makeField(recipe), list = all.map((n) => made.mesh(n).distance);
        fields.set(mesh, (x, y, z) => min(...list.map((d) => d(x, y, z))));
      }
      return fields.get(mesh);
    },
    /** Going from `from` the way `dir`, the first point of the surface; null when none is met. */
    hit(from, dir, mesh = "body") {
      if (mesh !== "torso" && !recipe.parts.some((p) => p.mesh === mesh && !p.cut)) return null;
      const d = b.field(mesh), way = unit(dir), outside = d(...from) > 0;
      let t = 0;
      for (let i = 0; i < 400 && t < 4; i += 1) {
        const at = plus(from, way, t), v = d(...at);
        if (outside ? v < 0.001 : v > -0.001) return at;
        t += max(0.004, min(0.15, Math.abs(v) * 0.7));
      }
      return null;
    },
    /** The surface seen from the front at (x, y); `or` when the body is not there. */
    front: (x, y, or = 0, mesh) => b.hit([x, y, 3], [0, 0, -1], mesh)?.[2] ?? or,
    back: (x, y, or = 0, mesh) => b.hit([x, y, -3], [0, 0, 1], mesh)?.[2] ?? or,
    top: (x, z, or = 0, mesh) => b.hit([x, 4, z], [0, -1, 0], mesh)?.[1] ?? or,
    /** The point of the surface out from a middle inside it, the way `dir`. */
    out: (middle, dir, mesh) => b.hit(middle, dir, mesh) ?? plus(middle, unit(dir), 0.2),
    /** A closed line round the body about `middle`, `lift` off its surface; `axis` is the neck's way. */
    around(middle, lift, { most = 0.9, count = 8, axis = [0, 1, 0], mesh } = {}) {
      const [, ay, az] = unit(axis), up = [0, -az, ay];
      return [...Array(count).keys()].map((i) => {
        const a = (i / count) * 2 * Math.PI, dir = plus([Math.sin(a), 0, 0], up, Math.cos(a));
        const at = b.hit(middle, dir, mesh);
        return plus(middle, dir, min(most, at ? hypot(...plus(at, middle, -1)) : 0.2) + lift);
      });
    },
  };
  return b;
}
