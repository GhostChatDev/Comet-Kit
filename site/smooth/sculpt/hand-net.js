// The hand as a net of its own. Blender made it once from the hand's form (tools/blender/hand_net.py): rings round
// every finger, two pieces for the picture. Here it is fitted to a person: by their own measures, then onto the formula.
import NETS from "./hand-net.json" with { type: "json" };
import { newton } from "./body-fit.js";
import { slope } from "./body-field.js";
import { smooth, lerp } from "./body-loft.js";
import { onFinger } from "./hand-form.js";
import { addTangents } from "../tangents.js";

const NAMES = ["index", "middle", "ring", "little", "thumb"];

/** Both hands as one mesh: { positions, normals, uv, indices, chartOf, weights }. */
export function handNet(person, distance, { light = false } = {}) {
  const net = NETS[light ? "light" : "full"], { measure: m, field: F } = person, P = F.parts.hand, { long, wide } = m.hand, digits = [...P.fingers, P.thumb], fore = F.parts.arm.segs[1].len;
  const on = net.points.map(([along, side, up, k, ...place]) => {
    // Near the palm a point goes by the palm's measures, out on a finger by that finger's own.
    const own = k === undefined ? 0 : k === 4 ? smooth(0.3, 0.75, place[0]) : smooth(0.1, 0.45, place[0]), palm = P.at(along * long, side * wide, up * wide);
    let p = newton(distance, own ? lerp(palm, onFinger(digits[k], place), own) : palm, 6, 0.004);
    if (Math.abs(distance(...p)) > 0.002) p = newton(distance, p, 8, 0.004);
    return { p, n: slope(distance, ...p, 0.0009) };
  });
  // Which bones hold a point: a finger's two, softly from joint to joint, and the hand; the wrist gives way to the forearm.
  const holds = net.points.map(([along, , , k = -1, t]) => {
    const arm = 1 - smooth(1.82, 2.08, 2 + (along * long) / fore), finger = k < 0 ? 0 : smooth(-0.1, 0.4, t), past = k < 0 ? 0 : smooth(0.86, 1.14, t), name = NAMES[k];
    const all = [["hand", (1 - finger) * (1 - arm)], ["forearm", arm * (1 - finger)], ...(finger ? [[name, finger * (1 - past)], [`${name}2`, finger * past]] : [])].filter(([, v]) => v > 0.002).sort((p, q) => q[1] - p[1]).slice(0, 4), sum = all.reduce((n, [, v]) => n + v, 0);
    return all.map(([bone, v]) => [bone, v / sum]);
  });
  // All faces of the net run the same way round: which way is out is asked once, of the whole hand.
  const out = net.faces.reduce((sum, [a, b, c, d]) => {
    const [p, q, r, s] = [a, b, c, d].map((i) => on[i].p), u = r.map((v, k) => v - p[k]), w = s.map((v, k) => v - q[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    return sum + n[0] * on[a].n[0] + n[1] * on[a].n[1] + n[2] * on[a].n[2];
  }, 0) > 0;
  const positions = [], normals = [], uv = [], indices = [], chartOf = [], weights = [];
  for (const side of [1, -1]) {
    const seen = new Map();
    net.faces.forEach((face, f) => {
      const id = face.map((v, c) => {
        const [a, b] = net.uv[f][c], key = `${v},${a},${b}`;
        if (!seen.has(key)) {
          seen.set(key, positions.length / 3);
          positions.push(side * on[v].p[0], on[v].p[1], on[v].p[2]); normals.push(side * on[v].n[0], on[v].n[1], on[v].n[2]); uv.push(a / 4095, 1 - b / 4095);
          weights.push(holds[v].map(([bone, s]) => [`${bone}_${side > 0 ? "l" : "r"}`, s]));
        }
        return seen.get(key);
      });
      const [a, b, c, d] = side > 0 === out ? id : [id[0], id[3], id[2], id[1]];
      indices.push(a, b, c, a, c, d); chartOf.push("hand", "hand");
    });
  }
  return addTangents({ positions: Float32Array.from(positions), normals: Float32Array.from(normals), uv: Float32Array.from(uv), indices: Uint32Array.from(indices), chartOf, weights });
}
