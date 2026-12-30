// The neck and head of the template: rows round the head at the heights of its own features,
// loops round each eye and the mouth, an ear grown from the side and a four sided crown.
import { eyeEdge, lipLine } from "./body-head.js";

const { sin, cos, sqrt, max, min, abs, PI } = Math;
export const HEAD_ANGLES = [0, 8, 27, 46, 68, 92, 118, 150, 180];

/** The first way out of the form, going from `o` towards `p`. Head units. */
function exit(f, o, p) {
  const d = [p[0] - o[0], p[1] - o[1], p[2] - o[2]], len = Math.hypot(...d);
  const at = (t) => [o[0] + (d[0] / len) * t, o[1] + (d[1] / len) * t, o[2] + (d[2] / len) * t];
  let t = 0, out = 0;
  while (t < 1.2) {
    const v = f(...at(t));
    if (v > 0) { out = t; break; }
    t += max(0.004, -v * 0.7);
  }
  let low = max(0, out - 0.04), high = out || 0.45;
  while (low > 0 && f(...at(low)) > 0) low -= 0.02;
  for (let i = 0; i < 14; i += 1) { const m = (low + high) / 2; if (f(...at(m)) > 0) high = m; else low = m; }
  return at(low);
}

const front = (f, x, y) => exit(f, [x, y, 0.05], [x, y, 0.6]);

/** The point of a feature loop: level counts inwards, s goes round. */
export function featurePoint(marks, form, kind, level, s) {
  const step = (list) => { const i = min(list.length - 2, max(0, Math.floor(level))), t = level - i; return list[i] + (list[i + 1] - list[i]) * t; };
  if (kind === "eye") {
    const e = marks.eye, a = (s * PI) / 180, u = cos(a), up = sin(a);
    const wide = step([1.75, 1.42, 1.2, 1.04, 0.98]), high = step([2.6, 1.9, 1.34, 1.02, 0.92]);
    const [hi, lo] = eyeEdge(marks, u), base = e.y + u * e.tilt * e.w;
    const edge = abs(up) < 0.01 ? base : up > 0 ? hi : lo;
    // Toward the nose the loops stop short of the bridge's own row.
    const x = max(step([0.046, 0.054, 0.06, 0.066, 0.069]), e.x + u * e.w * wide), y = base + (edge - base) * high;
    // The lids are laid on spheres round the ball, not on the field, so their edges stay clean.
    const lift = step([0.03, 0.017, 0.012, 0.007, -0.003]);
    const under = (e.r + lift) ** 2 - (x - e.x) ** 2 - (y - e.y) ** 2;
    const on = e.z + sqrt(max(0.0001, under));
    if (level >= 2) return [x, y, on];
    // Round the lids the skin of the socket never sinks behind the ball.
    const skin = front(form, x, y)[2];
    return [x, y, under > 0 ? max(skin, on) : skin];
  }
  const { w, lip } = marks.mouth, angles = [270, 300, 325, 360, 395, 420, 450];
  const i = min(5, Math.floor(s)), a = ((angles[i] + (angles[i + 1] - angles[i]) * (s - i)) * PI) / 180;
  const x = max(0, cos(a)) * w * step([1.48, 1.13, 1.03, 0.93]);
  const up = sin(a), bow = up > 0 ? -0.22 * lip * max(0, 1 - x / (w * 0.3)) * (level < 1.5 ? 1 : 0) : 0;
  const tall = up > 0 ? step([0.046, lip * 1.08, lip * 0.6, 0.004]) : step([0.068, lip * 1.5, lip * 0.85, 0.004]);
  const y = lipLine(marks, x) + (abs(up) < 0.01 ? 0 : up * (level > 2 ? 1 : abs(up) ** -0.25) * tall + bow);
  return front(form, x, y);
}

export function headNet(net, m, field, under) {
  const { marks, centre, H } = field, { eye, nose, mouth } = marks, { vert, quad, strip } = net;
  const skull = (x, y, z) => field.head(centre[0] + x * H, centre[1] + y * H, centre[2] + z * H) / H;
  const world = (q) => [centre[0] + q[0] * H, centre[1] + q[1] * H, centre[2] + q[2] * H];
  const weight = (y) => (y < -0.36 ? { neck: 0.5, head: 0.5 } : { head: 1 });
  // [height at the front, at the side, at the back] of each row.
  const rows = [
    [-0.535, -0.42, -0.33], [mouth.y - 0.135, -0.335, -0.25], [mouth.y - 0.09, -0.27, -0.18], [mouth.y, -0.215, -0.12],
    [mouth.y + 0.064, -0.18, -0.07], [nose.y - 0.048, -0.16, -0.035], [nose.y + 0.004, -0.14, -0.005], [eye.y - 0.085, -0.08, 0.05],
    [eye.y, 0.0, 0.11], [eye.y + 0.105, 0.09, 0.19], [0.22, 0.21, 0.28], [0.36, 0.35, 0.37], [0.45, 0.45, 0.45],
  ];
  const heightAt = (r, deg) => {
    const [f, s, b] = rows[r];
    if (deg <= 27) return f;
    return deg <= 92 ? f + (s - f) * ((deg - 27) / 65) : s + (b - s) * ((deg - 92) / 88);
  };
  const ring = rows.map((_, r) => HEAD_ANGLES.map((deg) => {
    const a = (deg * PI) / 180, y = heightAt(r, deg);
    const o = [0, min(0.12, max(-0.24, y + 0.02)), -0.035];
    const aim = [deg === 180 ? 0 : sin(a) * 0.4, y, cos(a) * 0.42 - 0.035];
    const p = exit(skull, o, aim);
    // On the face the guide lies almost straight behind, and the corner stays near it.
    const face = deg <= 46 && r >= 1 && r <= 9;
    return vert(world(p), world(face ? [p[0] * 0.8, p[1], -0.035] : o), weight(y), face ? { calm: deg <= 8 ? 0.12 : 0.6 } : {});
  }));
  strip(under, ring[0], "body", { closed: false });
  // Holes for the mouth, the eye and the ear.
  const holes = [[3, 5, 0, 2], [8, 10, 1, 3], [6, 9, 5, 6]];
  for (let r = 0; r + 1 < rows.length; r += 1) {
    strip(ring[r], ring[r + 1], "body", { closed: false, skip: (c) => holes.some(([a, b, l, h]) => r + 1 >= a && r + 1 < b && c >= l && c < h) });
  }
  // The outermost loop keeps no curve of its own: it may slide to even the faces out.
  const feature = (kind, level, s) => {
    const p = world(featurePoint(marks, skull, kind, level, s));
    return vert(p, level ? world([0, 0, 0]) : [p[0], p[1], p[2] - 0.08 * H], { head: 1 }, level ? { par: [kind, level, s] } : { calm: 0.5 });
  };
  // Mouth: the edge of the hole, then lips and the line, then a small closed pocket.
  let last = [ring[2][0], ring[2][1], ring[2][2], ring[3][2], ring[4][2], ring[4][1], ring[4][0]];
  const onMiddle = (ids, list) => list.forEach((i) => { net.verts[ids[i]].p[0] = 0; });
  for (let level = 0; level < 4; level += 1) {
    const next = [0, 1, 2, 3, 4, 5, 6].map((s) => feature("mouth", level, s));
    onMiddle(next, [0, 6]);
    strip(last, next, "body", { closed: false });
    last = next;
  }
  const deep = (s, t) => { const y = lipLine(marks, 0); return vert(world([s, y, 0.3 - t]), world([0, 0, 0]), { head: 1 }, { free: true }); };
  const m0 = deep(0, 0), q = deep(mouth.w * 0.5, 0);
  quad(last[0], last[1], q, m0, "mouth");
  quad(last[1], last[2], last[3], q, "mouth");
  quad(q, last[3], last[4], last[5], "mouth");
  quad(m0, q, last[5], last[6], "mouth");
  // Eye: eight corners round the hole, loops in to the lid's edge and under it.
  const [e0, e1, e2] = [ring[7], ring[8], ring[9]];
  let loop = [e0[1], e0[2], e0[3], e1[3], e2[3], e2[2], e2[1], e1[1]];
  const degrees = [225, 270, 315, 360, 405, 450, 495, 540];
  for (let level = 0; level <= 4; level += 1) {
    const next = degrees.map((s) => feature("eye", level, s));
    strip(loop, next, "body");
    loop = next;
  }
  earNet(net, m, marks, world, [ring[5][5], ring[5][6], ring[6][6], ring[7][6], ring[8][6], ring[8][5], ring[7][5], ring[6][5]]);
  crown(net, ring[rows.length - 1], skull, world);
}

const EAR = [[0.048, 0.092, 0.022], [0.062, 0.118, 0.046], [0.048, 0.096, 0.052], [0.03, 0.058, 0.026]];

/** A point of an ear loop: level 0 to 3 from the root over the rim into the bowl, s in degrees. */
export function earPoint(marks, level, s) {
  const { f, man } = marks, size = 1 + 0.12 * f.ears + 0.05 * man, wide = 1 + 0.07 * f.width + 0.02 * man;
  const i = min(2, max(0, Math.floor(level))), t = level - i;
  const [deep, tall, out] = [0, 1, 2].map((k) => EAR[i][k] + (EAR[i + 1][k] - EAR[i][k]) * t);
  const a = (s * PI) / 180, back = cos(a), up = sin(a);
  const y = -0.055 + up * tall * size, z = -0.075 - back * deep * size * (up < 0 ? 0.8 : 1) + up * 0.018;
  return [0.345 * wide + out + back * deep * 0.45 - (up < 0 ? -up * 0.012 : 0), y, z];
}

function earNet(net, m, marks, world, base) {
  const turns = [225, 315, 345, 375, 405, 495, 525, 555], wide = 1 + 0.07 * marks.f.width + 0.02 * m.man;
  let last = base;
  for (let level = 0; level < 4; level += 1) {
    const next = turns.map((s) => net.vert(world(earPoint(marks, level, s)), world([0, -0.055, -0.075]), { head: 1 }, { free: true, par: ["ear", level, s] }));
    net.strip(last, next, "ear");
    last = next;
  }
  const c = net.vert(world([0.374 * wide, -0.05, -0.07]), world([0, -0.05, -0.07]), { head: 1 }, { free: true });
  const [a, b, d, e, f, g, h, i] = last;
  net.quad(a, b, c, i, "ear"); net.quad(b, d, e, c, "ear"); net.quad(c, e, f, g, "ear"); net.quad(i, c, g, h, "ear");
}

function crown(net, rim, skull, world) {
  const o = [0, 0.1, -0.05];
  const point = (x, z) => net.vert(world(exit(skull, o, [x, 0.6, z])), world(o), { head: 1 });
  const at = (i) => net.verts[rim[i]].p;
  const zFront = (at(0)[2] - world(o)[2]) / (world([0, 0, 1])[2] - world([0, 0, 0])[2]), zBack = (at(8)[2] - world(o)[2]) / (world([0, 0, 1])[2] - world([0, 0, 0])[2]);
  const xSide = at(4)[0] / (world([1, 0, 0])[0] - world([0, 0, 0])[0]);
  // A grid 2 wide and 4 deep whose edge is the rim and the middle line.
  const grid = [0, 1, 2].map(() => []);
  [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [1, 4], [0, 4]].forEach(([u, v], i) => { grid[u][v] = rim[i]; });
  for (let v = 1; v < 4; v += 1) {
    const z = zFront + (zBack - zFront) * (v / 4) - 0.05 * 0;
    grid[0][v] = point(0, z * 0.8 - 0.01);
    net.verts[grid[0][v]].p[0] = 0;
    grid[1][v] = point(xSide * 0.55, z * 0.75 - 0.01);
  }
  for (let u = 0; u < 2; u += 1) for (let v = 0; v < 4; v += 1) net.quad(grid[u][v], grid[u + 1][v], grid[u + 1][v + 1], grid[u][v + 1], "crown");
}
