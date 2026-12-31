// The template net of the whole person: one half is made by code along the bones, then mirrored.
import { add, sub, unit, cross, lerp, smooth } from "./body-loft.js";
import { cage, mirror, orient } from "./body-cage.js";
import { headNet } from "./body-net-head.js";
import { handNet } from "./body-net-hand.js";

const { PI, sin, cos } = Math;
const TORSO = [0, 22, 45, 68, 90, 112, 135, 158, 180];
const rad = (d) => (d * PI) / 180;

function spine(m, y) {
  const list = [["hips", m.y.crotch + 0.05], ["spine", m.y.waist + 0.03], ["chest", m.y.chest], ["neck", m.y.neck + 0.02]];
  if (y <= list[0][1]) return { hips: 1 };
  for (let i = 1; i < list.length; i += 1) {
    if (y <= list[i][1]) { const k = smooth(list[i - 1][1], list[i][1], y); return { [list[i - 1][0]]: 1 - k, [list[i][0]]: k }; }
  }
  return { neck: 1 };
}

export function templateCage(m, field) {
  const net = cage(), { vert, quad, strip } = net, P = field.parts, { w, y, H } = m;
  const y0 = y.crotch - 0.005, y1 = y.neck + H * 0.04;
  const a = w.arm, shoulderY = y.shoulder;
  const low = shoulderY - a * 3.1, high = shoulderY - a * 0.15;
  const torsoRing = (h, originY) => TORSO.map((deg) => {
    const q = P.torso.surface((h - y0) / (y1 - y0), rad(deg));
    const p = deg === 180 || deg === 0 ? [0, q.p[1], q.p[2]] : q.p;
    return vert(p, [0, originY ?? q.o[1], q.o[2]], spine(m, h));
  });
  const heights = [y.crotch + 0.045, y.hip + 0.01, y.waist - 0.05, y.waist - 0.012, y.waist + 0.03, y.rib,
    (y.rib + low) / 2, low, lerp([low], [high], 1 / 3)[0], lerp([low], [high], 2 / 3)[0], high];
  const rows = heights.map((h, i) => torsoRing(h, i > 8 ? low : undefined));
  // Over the shoulders and up the neck.
  rows.push(TORSO.map((deg) => {
    const c = cos(rad(deg)), s = sin(rad(deg));
    const rx = lerp([w.neck * 1.25], [w.shoulder * 0.62], s ** 1.5)[0];
    const p = [deg % 180 ? s * rx : 0, shoulderY + H * (0.11 - 0.05 * s * s), c * w.neck * (c > 0 ? 1.25 : 1.45) - 0.012];
    return vert(p, [0, low, -0.012], spine(m, p[1]));
  }));
  const nb = P.neck;
  for (const [t, tilt] of [[0.34, 0.1], [0.6, 0.05]]) {
    rows.push(TORSO.map((deg) => {
      const q = nb.surface(t + tilt * (1 - cos(rad(deg))), rad(deg));
      return vert(deg % 180 ? q.p : [0, q.p[1], q.p[2]], q.o, { neck: 1 });
    }));
  }
  for (let r = 0; r + 1 < rows.length; r += 1) {
    strip(rows[r], rows[r + 1], "body", { closed: false, row: r, skip: (c) => r >= 7 && r < 10 && c >= 3 && c < 5 });
  }
  headNet(net, m, field, rows[rows.length - 1]);

  // Legs: the lower row of the torso and one corner between the legs.
  const c = vert([0, y.crotch - 0.012, -0.008], [0, y.crotch + 0.06, -0.008], { hips: 0.5, thigh_l: 0.25, thigh_r: 0.25 });
  let last = [...rows[0], c], legRow = 0, armRow = 0, footRow = 0;
  const hole = [25, 0, -30, -60, -90, -120, -150, -180, -210, -270], even = [36, 0, -36, -72, -108, -144, -180, -216, -252, -288];
  const legW = (t) => {
    if (t < 0.6) { const k = smooth(-0.05, 0.45, t); return { thigh_l: k, hips: 1 - k }; }
    if (t < 1.5) { const k = smooth(0.82, 1.18, t); return { thigh_l: 1 - k, shin_l: k }; }
    const k = smooth(1.85, 2.15, t), e = smooth(2.45, 2.62, t);
    return { shin_l: 1 - k, foot_l: k * (1 - e), toe_l: k * e };
  };
  for (const [t, k] of [[0.27, 0.35], [0.45, 0.7], [0.65, 1], [0.8, 1], [0.91, 1], [1.0, 1], [1.09, 1], [1.21, 1], [1.38, 1], [1.445, 1], [1.49, 1], [1.66, 1], [1.8, 1]]) {
    const next = hole.map((deg, i) => { const q = P.leg.surface(t, rad(deg + (even[i] - deg) * k)); return vert(q.p, q.o, legW(t)); });
    strip(last, next, "leg", { row: legRow++ });
    last = next;
  }
  // The foot: rows that turn from facing down to facing forward round the heel.
  for (const [t, turn, keep] of [[0.98, 0.45, 1], [1.45, 0.85, 1], [2.05, 1, 1], [2.55, 1, 1], [2.92, 1, 0.98], [3.06, 1, 0.72]]) {
    const { centre } = P.foot.at(t), [rx, rf, rb] = P.foot.radii(t);
    const along = unit([0, -cos((turn * PI) / 2), sin((turn * PI) / 2)]), up = cross([-1, 0, 0], along);
    const next = even.map((deg) => {
      const s = sin(rad(deg)), k = cos(rad(deg)), rz = k >= 0 ? rf : rb;
      const r = keep * (Math.abs(s / rx) ** 2.3 + Math.abs(k / rz) ** 2.3) ** (-1 / 2.3);
      const p = add(add(centre, [-1, 0, 0], s * r), up, k * r);
      return vert([p[0], Math.max(0.002, p[1]), p[2]], [centre[0], Math.max(0.012, centre[1]), centre[2]], legW(1.6 + t * 0.4));
    });
    strip(last, next, "foot", { row: footRow++ });
    last = next;
  }
  const toe = (i, j, k, l) => quad(last[i], last[j], last[k], last[l], "foot");
  toe(9, 0, 7, 8); toe(0, 1, 6, 7); toe(1, 2, 5, 6); toe(2, 3, 4, 5);

  // Arms: the hole in the side of the torso, ten corners round, down to the wrist.
  const at = (r, col) => rows[r][col];
  let arm = [at(7, 3), at(7, 4), at(7, 5), at(8, 5), at(9, 5), at(10, 5), at(10, 4), at(10, 3), at(9, 3), at(8, 3)];
  for (const id of arm) net.verts[id].w = { chest: 0.62, upperarm_l: 0.38 };
  const from = [45, 90, 135, 165, 195, 225, 270, 315, 345, 375], to = [36, 72, 108, 144, 180, 216, 252, 288, 324, 360];
  const armW = (t) => {
    if (t < 0.6) { const k = smooth(-0.15, 0.42, t); return { upperarm_l: k, chest: 1 - k }; }
    if (t < 1.5) { const k = smooth(0.82, 1.18, t); return { upperarm_l: 1 - k, forearm_l: k }; }
    const k = smooth(1.82, 2.08, t);
    return { forearm_l: 1 - k, hand_l: k };
  };
  for (const [t, k] of [[0.24, 0.6], [0.38, 0.9], [0.57, 1], [0.76, 1], [0.9, 1], [1.0, 1], [1.1, 1], [1.24, 1], [1.5, 1], [1.72, 1], [1.81, 1], [1.89, 1], [2.0, 1]]) {
    const next = from.map((deg, i) => { const q = P.arm.surface(t, rad(deg + (to[i] - deg) * k)); return vert(q.p, q.o, armW(t)); });
    strip(arm, next, "arm", { row: armRow++ });
    arm = next;
  }
  handNet(net, m, field, arm, "_l");
  mirror(net);
  orient(net.verts, net.faces);
  return net;
}
