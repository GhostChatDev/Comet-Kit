// The upper lid: a thin shell just over the eye ball, above a tilted arch, that passes into the
// head all round. Near the head it takes the head's own normals and its colour, so that the two
// read as one skin.
import { painter, shadeMesh, colourOf } from "./paint.js";
import { normalsOf } from "./normals.js";
import { slope } from "./tidy.js";

const { sin, cos, tan, atan, asin, atan2, sqrt, max, min, PI, hypot } = Math;
const rad = (deg) => (deg * PI) / 180;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const AROUND = 24, UP = [0, 0.05, 0.16, 0.38, 0.68];

/** The eyes of a recipe, one for each side: { eye, side (-1 for the mirrored one), at }. */
export const sidesOf = (recipe) => (recipe.eyes || []).flatMap((eye) => (eye.mirror ? [1, -1] : [1])
  .map((side) => ({ eye, side, at: [eye.at[0] * side, eye.at[1], eye.at[2]] })));

/**
 * The lid's own directions for one eye. `margin(p)` is the angle of a point above the lid's edge,
 * `point(round, up, radius)` a point `up` radians above the edge.
 */
export function lidFrame(eye, side = 1) {
  const { at, open = 32, tilt = 0, yaw = 0 } = eye;
  const [ca, sa, cb, sb] = [cos(rad(yaw)), sin(rad(yaw)), cos(rad(tilt)), sin(rad(tilt))];
  // The edge arches: highest in front, down at the two corners.
  const edge = (round) => atan(tan(rad(open)) * max(0.12, cos(round)));
  const point = (round, up, radius) => {
    const high = min(PI / 2, edge(round) + up);
    const [x, y, z] = [cos(high) * sin(round), sin(high), cos(high) * cos(round)].map((v) => v * radius);
    const e = x * cb - y * sb, v = x * sb + y * cb;
    return [side * (at[0] + e * ca + z * sa), at[1] + v, at[2] - e * sa + z * ca];
  };
  const margin = (x, y, z) => {
    const u = x * side - at[0], v = y - at[1], w = z - at[2];
    const e = u * ca - w * sa, f = u * sa + w * ca, a = e * cb + v * sb, b = v * cb - e * sb;
    return asin(max(-1, min(1, b / (hypot(a, b, f) || 1)))) - edge(atan2(a, f));
  };
  return { edge, point, margin };
}

/** One lid as points and triangles: the outer face, the rounded edge, the inner face. */
function shell(eye, side) {
  const { r, thick = 0.1 } = eye, frame = lidFrame(eye, side);
  const positions = [], indices = [], outer = [];
  const ring = (up, radius, isOuter) => {
    const first = positions.length / 3;
    for (let i = 0; i < AROUND; i += 1) {
      const round = (i / AROUND) * 2 * PI;
      positions.push(...frame.point(round, up * (PI / 2 - frame.edge(round)), radius));
      outer.push(isOuter);
    }
    return first;
  };
  const far = r * (1 + thick), near = r * 1.012, mid = (far + near) / 2;
  const pole = (radius, isOuter) => { positions.push(...frame.point(0, PI, radius)); outer.push(isOuter); return positions.length / 3 - 1; };
  const rings = UP.map((up) => ring(up, far, true)).reverse();
  // The edge is round: two rings a little under the line, between the two faces.
  rings.push(ring(-0.028, mid + (far - mid) * 0.7, true), ring(-0.03, mid - (mid - near) * 0.6, false));
  rings.push(...UP.map((up) => ring(up, near, false)));
  const top = pole(far, true), under = pole(near, false);
  const tri = (a, b, c) => indices.push(a, side > 0 ? b : c, side > 0 ? c : b);
  for (let i = 0; i < AROUND; i += 1) {
    const n = (i + 1) % AROUND;
    tri(top, rings[0] + i, rings[0] + n);
    for (let j = 0; j + 1 < rings.length; j += 1) {
      tri(rings[j] + i, rings[j + 1] + i, rings[j + 1] + n);
      tri(rings[j] + i, rings[j + 1] + n, rings[j] + n);
    }
    tri(rings.at(-1) + n, rings.at(-1) + i, under);
  }
  return { positions, indices, outer };
}

/** The darker line along the lid's edge, and how strong it is at a point. */
export function lidLine(recipe, hostName) {
  const eyes = sidesOf(recipe).filter((s) => s.eye.mesh === hostName).map((s) => ({
    ...s, margin: lidFrame(s.eye, s.side).margin,
    line: s.eye.lash === undefined ? null : colourOf(recipe, s.eye.lash),
  }));
  return (x, y, z, rgb) => {
    let best = eyes[0], far = 1e9;
    for (const one of eyes) {
      const d = (x - one.at[0]) ** 2 + (y - one.at[1]) ** 2 + (z - one.at[2]) ** 2;
      if (d < far) { far = d; best = one; }
    }
    const share = smooth(0.17, 0.01, best.margin(x, y, z));
    for (let k = 0; k < 3; k += 1) rgb[k] += ((best.line ? best.line[k] : rgb[k] * 0.38) - rgb[k]) * share * (best.line ? 0.85 : 1);
    return rgb;
  };
}

/** Where a point inside the head comes out on its skin: shade is read there. */
function onSkin(distance, p) {
  const d = distance(...p);
  if (d >= 0) return p;
  const g = slope(distance, ...p, 0.004), long = g[0] ** 2 + g[1] ** 2 + g[2] ** 2 || 1;
  return p.map((c, k) => c - (g[k] * d) / long);
}

/** The lids of every mesh with eyes, one mesh "<name> lids" for each. */
export function lidMeshes(recipe, field) {
  const hosts = [...new Set((recipe.eyes || []).map((e) => e.mesh))];
  return hosts.map((name) => {
    const host = field.mesh(name), paint = painter(recipe, field, host), line = lidLine(recipe, name);
    const positions = [], indices = [], outer = [], reach = [], joints = [];
    for (const { eye, side } of sidesOf(recipe).filter((s) => s.eye.mesh === name)) {
      const made = shell(eye, side), first = positions.length / 3;
      const bone = eye.bone === undefined ? undefined : field.side(eye.bone, eye.at[0] * side < 0);
      const joint = max(0, field.bones.findIndex((b) => b.name === bone));
      positions.push(...made.positions);
      indices.push(...made.indices.map((v) => v + first));
      outer.push(...made.outer);
      for (let v = 0; v < made.positions.length / 3; v += 1) { joints.push(joint, 0, 0, 0); reach.push(eye.r * 0.32); }
    }
    const points = Float32Array.from(positions), normals = normalsOf(points, indices);
    const colours = new Float32Array(points.length), spots = new Float32Array(points.length);
    for (let v = 0; v < points.length / 3; v += 1) {
      const p = [points[v * 3], points[v * 3 + 1], points[v * 3 + 2]];
      const share = outer[v] ? 1 - smooth(0, reach[v], host.distance(...p)) : 0;
      if (share > 0) {
        const g = slope(host.distance, ...p, 0.008), long = hypot(...g) || 1;
        const n = [0, 1, 2].map((k) => normals[v * 3 + k] * (1 - share) + (g[k] / long) * share);
        const size = sqrt(n[0] ** 2 + n[1] ** 2 + n[2] ** 2) || 1;
        normals.set(n.map((c) => c / size), v * 3);
      }
      colours.set(line(...p, paint(...p).rgb), v * 3);
      spots.set(onSkin(host.distance, p), v * 3);
    }
    const shade = new Float32Array(points.length).fill(1);
    shadeMesh(field.scene, host, { positions: spots, normals }, shade);
    for (let k = 0; k < colours.length; k += 1) colours[k] *= shade[k];
    const weights = new Float32Array(joints.length);
    for (let v = 0; v < weights.length; v += 4) weights[v] = 1;
    return {
      name: `${name} lids`, look: host.look, positions: points, normals, colours, shade,
      indices: Uint32Array.from(indices), joints: Uint16Array.from(joints), weights,
    };
  });
}
