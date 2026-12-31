// The big northern fighter's own pieces, from five simple shapes: stacked rings (beard), tubes along a
// line (braids, moustache), boxes with cut corners (brows, buckle), flat shapes with thickness (shield)
// and rough balls (fur). Pieces on the head are built before the head is made larger.
import { ring, add, lerp, dice } from "./shapes.mjs";

const STEEL = "#c9ced2";
export const METAL = { metal: true };

/** A rough ball: two uneven rings between two points. */
export function ball(mesh, [x, y, z], r, colour, bind, seed = 0) {
  const rings = [-0.45, 0.45].map((h, j) => ring(x, y + h * r, z, r * 0.9, r * 0.9, 6, j * 0.5 + seed)
    .map((p, i) => { const k = 0.75 + 0.55 * dice(x + i, y + j, z + seed); return [x + (p[0] - x) * k, p[1] + (dice(i, seed, j) - 0.5) * r * 0.5, z + (p[2] - z) * k]; }));
  mesh.loft(rings, colour, bind);
  for (let i = 0; i < 6; i += 1) {
    mesh.out(rings[1][i], rings[1][(i + 1) % 6], [x, y + r, z], [x, y, z], colour, bind);
    mesh.out(rings[0][i], rings[0][(i + 1) % 6], [x, y - r, z], [x, y, z], colour, bind);
  }
}

/** A tube along `path`, `wide` at each point. */
export function tube(mesh, path, wide, colour, bind, more) {
  for (let i = 0; i + 1 < path.length; i += 1) mesh.bar(path[i], path[i + 1], wide[i], wide[i], colour, typeof bind === "function" ? bind(i) : bind, { sides: 5, w2: wide[i + 1], t2: wide[i + 1], more });
}

/** A box with its corners cut: eight sides, narrower at top and bottom. */
export function cutBox(mesh, [x, y, z], [w, h, d], colour, bind, more) {
  const c = 0.28, side = (s, py) => [[-1 + c, -1], [1 - c, -1], [1, -1 + c], [1, 1 - c], [1 - c, 1], [-1 + c, 1], [-1, 1 - c], [-1, -1 + c]].map(([a, b]) => [x + (a * w * s) / 2, py, z + (b * d * s) / 2]);
  mesh.loft([side(0.72, y - h / 2), side(1, y - h * 0.25), side(1, y + h * 0.25), side(0.72, y + h / 2)], colour, bind, { top: true, bottom: true, more });
}

const onBeard = (p) => { const t = Math.min(1, Math.max(0, (52 - p[1]) / 5)); return t <= 0 ? [["head", 1]] : t >= 1 ? [["beard", 1]] : [["head", 1 - t], ["beard", t]]; };

// Rows of each beard: [height, half width, half depth, how far forward].
const BEARDS = {
  full: [[55.3, 3.9, 2.0, 1.6], [52.8, 4.5, 2.5, 2.5], [49.8, 3.8, 2.1, 3.5], [46.6, 1.5, 1.0, 4.1]],
  braided: [[55.2, 3.7, 1.7, 1.7], [52.8, 4.6, 2.4, 2.5], [49.8, 4.5, 2.3, 3.6], [46.6, 3.3, 1.8, 4.5], [44.2, 1.7, 1.1, 4.8]],
  long: [[55.6, 3.9, 2.0, 1.6], [52.6, 4.4, 2.4, 2.6], [48.4, 3.7, 1.9, 3.9], [44.0, 2.5, 1.4, 4.4], [39.6, 0.6, 0.5, 4.5]],
  short: [[55.3, 3.9, 2.0, 1.6], [53.0, 3.8, 2.3, 2.1], [51.0, 2.3, 1.6, 2.6]],
};

/** A big beard of stacked rings with a heavy moustache; "braided" hangs two braids with steel rings. */
export function beard(mesh, m, { colour, style = "short" }) {
  const rows = BEARDS[style] ?? BEARDS.short;
  mesh.loft(rows.map(([y, rx, rz, z]) => ring(0, y, z, rx, rz, 9)), colour, style === "short" ? "head" : onBeard, { top: true, bottom: true });
  const long = style === "short" ? 0.62 : 1;
  for (const k of [-1, 1]) tube(mesh, [[k * 0.2, 55.7, 4.6], [k * 2.3 * long, 55.2, 4.4], [k * 3.8 * long, 55.7 - 2.5 * long, 3.7], [k * 4.2 * long, 55.7 - 5.1 * long, 3.6]], [1.5 * long, 1.7 * long, 1.2 * long, 0.3], colour, "head");
  if (style !== "braided") return;
  for (const k of [-1, 1]) {
    tube(mesh, [[k * 1.5, 46.0, 5.4], [k * 2.0, 43.2, 5.8], [k * 1.7, 40.6, 5.6], [k * 2.1, 38.2, 5.5]], [2.0, 1.6, 1.5, 0.6], colour, "beard");
    mesh.loft([ring(k * 1.72, 40.4, 5.6, 1.0, 1.0, 6), ring(k * 1.72, 41.4, 5.62, 1.0, 1.0, 6)], STEEL, "beard", { more: METAL });
  }
}

/** Fur over the shoulders and round the boot tops: many rough balls. */
export function fur(mesh, m, { colour, boots = 14.2 }) {
  const arm = (k) => (p) => (Math.abs(p[0]) > m.sx - 0.6 ? [["chest", 0.55], [k < 0 ? "arm_l" : "arm_r", 0.45]] : [["chest", 1]]);
  for (const k of [-1, 1]) {
    for (const [x, y, z, r] of [[2.6, 52.4, -2.6, 2.6], [5.6, 52.4, -2.2, 3.2], [8.6, 51.8, -1.4, 3.6], [10.2, 50.6, 1.2, 3.3], [8.0, 51.6, 2.8, 3.0], [5.2, 51.8, 3.4, 2.5], [12.0, 49.0, -0.4, 3.0], [11.0, 48.2, 2.2, 2.4]]) ball(mesh, [k * x * (m.sx / 10.4) * 1.08, y, z], r * 1.18, colour, arm(k), x * k);
    const lx = k * (m.footX + (m.kneeX - m.footX) * ((boots - m.ankle) / (m.knee - m.ankle)));
    for (let i = 0; i < 7; i += 1) { const a = (i / 7) * Math.PI * 2; ball(mesh, [lx + Math.sin(a) * 2.55, boots + (i % 2) * 0.6, Math.cos(a) * 2.65], 2.0, colour, `shin_${k < 0 ? "l" : "r"}`, i + k); }
  }
}

/** A big round shield of boards with a pale rim, a steel boss and studs, held by the hand behind it. */
export function shield(mesh, m, { side = -1, wood = "#c8854a", rim = "#f0ddb0" }) {
  const k = side, c = [k * (m.wrist[0] + 2.6), m.wrist[1] - 0.6, 4.4], turn = k * 0.3, R = 9.6, n = 12;
  const u = [Math.cos(turn), 0, -Math.sin(turn)], v = [0, 1, 0], out = [Math.sin(turn), 0, Math.cos(turn)];
  const at = (a, r, d = 0) => [0, 1, 2].map((i) => c[i] + u[i] * Math.sin(a) * r + v[i] * Math.cos(a) * r + out[i] * d);
  const bind = k < 0 ? "hand_l" : "hand_r", more = { part: k < 0 ? "held_l" : "held_r" }, metal = { ...more, ...METAL };
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
    mesh.out(at(a, R, 0.6), at(b, R, 0.6), at(0, 0, 2.0), at(0, 0, -6), wood, bind, more);
    mesh.out(at(a, R, -0.3), at(b, R, -0.3), at(0, 0, 0.2), at(0, 0, 6), "#8a5530", bind, more);
    mesh.bar(at(a, R, 0.2), at(b, R, 0.2), 1.6, 1.7, rim, bind, { side: out, more });
    if (i % 3 === 0) mesh.gem(at(a + 0.26, R * 0.66, 1.4), 0.7, 0.8, STEEL, bind, { n: 4, more: metal });
  }
  mesh.gem(at(0, 0, 2.2), 2.7, 2.5, STEEL, bind, { n: 8, low: 1.8, more: metal });
}

/** Hair swept back over the head, tied into a short tail. */
export function swept(mesh, m, { colour }) {
  for (const x of [-3.0, -1.8, -0.6, 0.6, 1.8, 3.0]) {
    const top = 65.6 - Math.abs(x) * 0.45;
    tube(mesh, [[x * 0.95, 62.6 - Math.abs(x) * 0.25, 3.3 - Math.abs(x) * 0.3], [x * 1.05, top, 0.4], [x * 0.9, top - 2.2, -3.6], [x * 0.4, 59.2, -5.0]], [1.5, 2.1, 1.8, 0.7], colour, "head");
  }
  tube(mesh, [[0, 60.0, -4.9], [0, 54.5, -6.6], [0, 49.0, -6.2]], [2.8, 2.4, 0.4], colour, "locks");
}

/** Studs along every strap, to catch the light; `studs` in a recipe adds a heavy steel buckle. */
export function studs(mesh, m, r) {
  for (const { side = -1 } of r.straps || []) {
    const w = m.broad, path = [[side * 4.6 * w, 50.6], [side * 1.6, 46.4], [-side * 1.8, 42], [-side * 4.0 * w, 39.6]];
    for (let i = 0; i + 1 < path.length; i += 1) for (const t of [0.3, 0.75]) {
      const x = lerp(path[i], path[i + 1], t)[0], y = lerp(path[i], path[i + 1], t)[1];
      mesh.gem([x, y, (mesh.depthAt(x, y, "torso") ?? 3.6) + 0.95], 0.55, 0.6, STEEL, "chest", { n: 4, more: METAL });
    }
  }
  if (!r.studs) return;
  cutBox(mesh, [0, 38.6, 4.7], [5.0, 4.4, 1.4], STEEL, "hips", METAL);
  cutBox(mesh, [0, 38.6, 5.4], [2.2, 2.0, 0.6], "#7a3f22", "hips");
}
