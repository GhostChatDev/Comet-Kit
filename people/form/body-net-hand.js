// The gloved hand of the template: the arm's ten corners go on as palm rows, four fingers grow
// from the end through an inset ring, the thumb from the side.
import { add, sub, unit, cross, dot, smooth } from "./body-loft.js";

export function handNet(net, m, field, wrist, side) {
  const P = field.parts.hand, L = m.hand.long, hw = m.hand.wide, th = m.hand.thick, { vert, quad, strip } = net;
  // Arm corners 9,0,1,2,3 are the palm side front to back; 8,7,6,5,4 the back of the hand.
  const inner = [9, 0, 1, 2, 3], outer = [8, 7, 6, 5, 4];
  const rows = [wrist];
  for (const [along, wide] of [[0.22, 1.0], [0.445, 0.98]]) {
    const row = new Array(10);
    for (let i = 0; i < 5; i += 1) {
      const s = hw * wide * (1 - 0.5 * i), soft = i % 4 ? 1 : 0.75;
      const o = P.at(L * along, s * 0.7, 0);
      row[inner[i]] = vert(P.at(L * along, s, -th * soft), o, { [`hand${side}`]: 1 });
      row[outer[i]] = vert(P.at(L * along, s, th * soft), o, { [`hand${side}`]: 1 });
    }
    rows.push(row);
  }
  strip(rows[0], rows[1], "hand", { skip: (i) => i === 8 }); // the thumb's side is between 8 and 9
  strip(rows[1], rows[2], "hand");
  // `corner` says which way each corner of the root lies from the finger's own line.
  const finger = (base, chain, name, stations, corner) => {
    let last = base;
    const [a, b, c] = chain.joints;
    for (const t of stations) {
      const from = t < 1 ? a : b, to = t < 1 ? b : c, k = t < 1 ? t : t - 1, tip = t > 2 ? 0.55 : 1;
      const centre = add(from, sub(to, from), k), axis = unit(sub(to, from));
      const r = chain.radii(t)[0] * tip;
      const next = base.map((id, n) => {
        // Each corner stays on the side of the finger where its corner of the palm is.
        const d = corner ? corner(axis, n) : sub(net.verts[id].p, base.reduce((s, j) => add(s, net.verts[j].p, 0.25), [0, 0, 0]));
        const flat = unit(add(d, axis, -dot(d, axis)));
        return vert(add(centre, flat, r * 1.2), centre, { [`${name}${side}`]: smooth(-0.1, 0.45, t) * (1 - smooth(0.86, 1.16, t)), [`${name}2${side}`]: smooth(0.86, 1.16, t), [`hand${side}`]: 1 - smooth(-0.1, 0.45, t) }, { calm: 0.25, ...(t > 0.5 ? { on: chain.distance } : {}) });
      });
      strip(last, next, name);
      last = next;
    }
    quad(last[0], last[1], last[2], last[3], name);
  };
  const names = ["index", "middle", "ring", "little"];
  for (let k = 0; k < 4; k += 1) {
    const r = rows[2], face = [r[outer[k]], r[outer[k + 1]], r[inner[k + 1]], r[inner[k]]];
    finger(face, P.fingers[k], names[k], [0.42, 0.88, 1.14, 1.55, 1.88, 2.06]);
  }
  const face = [rows[0][8], rows[1][outer[0]], rows[1][inner[0]], rows[0][9]];
  // The thumb leaves the palm's side almost along its corners, so these are set square to it.
  const square = (axis, n) => {
    const up = unit(add(P.back, axis, -dot(P.back, axis))), across = unit(cross(axis, up));
    const on = dot(across, P.d) > 0 ? across : across.map((v) => -v);
    return add(up.map((v) => v * (n < 2 ? 1 : -1)), on, n === 1 || n === 2 ? 1 : -1);
  };
  finger(face, P.thumb, "thumb", [0.75, 1.0, 1.2, 1.6, 1.88, 2.06], square);
}
