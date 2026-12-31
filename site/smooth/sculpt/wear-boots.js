// A pair of shoes as meshes: even rows from the opening down to the sole, its edge kept sharp, the underside, and real laces.
import { slope } from "./body-field.js";
import { bakeSkin } from "./skin-bake.js";
import { addTangents } from "../tangents.js";
import { shoeForm, shoeOf } from "./shoe-form.js";
import { shoeLines, laces } from "./shoe-lines.js";
import { smooth } from "./body-loft.js";

const { max, min, hypot, sin, cos, PI } = Math;
/** The left shoe's distance; z is counted from the back of the heel, x from the shoe's middle. */
export const bootForm = (m, kind) => shoeForm(m, kind);

/** From inside straight out to the surface. `y` is counted from the foot's own slope, `floor`: the line runs down with the foot, so it never leaves it below. */
function out(f, x, y, z, dx, dz, floor = () => 0) {
  const at = (t) => y + floor(z + dz * t);
  let t = 0.004; while (t < 0.36 && f(x + dx * t, at(t), z + dz * t) < 0) t += 0.004;
  let lo = max(0, t - 0.004), hi = t;
  for (let k = 0; k < 11; k += 1) { const q = (lo + hi) / 2; if (f(x + dx * q, at(q), z + dz * q) > 0) hi = q; else lo = q; }
  return [x + dx * lo, at(lo), z + dz * lo];
}

/** The net: { positions, normals, uv, indices, chartOf }. */
function shoeNet(form, m, { around, rows }) {
  const { L, W, high } = form, { s } = m, f = form.distance, mid = [0, 0.42 * L], positions = [], normals = [], uv = [], indices = [], chartOf = [];
  // Directions so that the points stand evenly along the outline, not crowded at the ball.
  const edge = (a) => out((x, _, z) => form.plan(x, z, form.K.welt * s), mid[0], 0, mid[1], sin(a), cos(a)), many = 240, long = [0];
  for (let i = 1, p = edge(-PI); i <= many; i += 1) { const q = edge(-PI + (i / many) * 2 * PI); long.push(long[i - 1] + hypot(q[0] - p[0], q[2] - p[2])); p = q; }
  const turn = Array.from({ length: around + 1 }, (_, i) => { const want = (i / around) * long[many]; let k = 1; while (k < many && long[k] < want) k += 1; return -PI + ((k - 1 + (want - long[k - 1]) / (long[k] - long[k - 1] || 1)) / many) * 2 * PI; });
  const floor = (z) => form.base(max(0, z) / L), over = (form.K.heel) * s, eye = (y) => (0.2 + 0.22 * (1 - smooth(0.045 * s, 0.08 * s, y))) * L;
  const columns = turn.map((a) => {
    const dx = sin(a), dz = cos(a), foot = edge(a), u = foot[2] / L, w = form.K.sole * s, low = form.under(u) - form.base(u), line = [];
    for (let k = 0; k <= 70; k += 1) { const y = high - over + (w + 0.0012 * s - high + over) * (k / 70); line.push(out(f, 0, y, eye(y), dx, dz, floor)); }
    // Even steps down the upper; then the welt's top and edge, and the sole's lower edge.
    const way = [0]; for (let k = 1; k < line.length; k += 1) way.push(way[k - 1] + hypot(...line[k].map((v, i) => v - line[k - 1][i])));
    const col = Array.from({ length: rows + 1 }, (_, j) => { const want = way[70] * (j / rows); let k = 1; while (k < 70 && way[k] < want) k += 1; const t = (want - way[k - 1]) / (way[k] - way[k - 1] || 1); return line[k - 1].map((v, i) => v + (line[k][i] - v) * min(1, t)); });
    for (const y of [w - 0.002 * s, (w + low) / 2, low + 0.0025 * s]) { const from = max(y, 0.0035 * s); col.push(out(f, mid[0], from, mid[1], dx, dz, floor).map((v, k) => (k === 1 ? v + y - from : v))); } // the arch stands clear of the ground: seen from there a lower place is found straight below
    const rim = col[col.length - 1];
    for (const t of [0.07, 0.5, 1]) { const zc = min(0.8 * L, max(0.14 * L, rim[2])), x = rim[0] * (1 - t), z = rim[2] + (zc - rim[2]) * t; col.push([x, form.under(z / L), z]); }
    return col;
  });
  const deep = columns[0].length, V = (j) => (j <= rows ? 0.01 + 0.66 * (j / rows) : [0.7, 0.735, 0.77, 0.785, 0.86, 0.94][j - rows - 1]);
  columns.forEach((col, i) => col.forEach((p, j) => { positions.push(...p); normals.push(...(j > rows + 3 ? [0, -1, 0] : slope(f, ...p, 0.0016))); uv.push(0.01 + (0.98 * i) / around, V(j)); }));
  for (let i = 0; i < around; i += 1) for (let j = 0; j < deep - 1; j += 1) { const a = i * deep + j, b = a + deep; indices.push(a, a + 1, b + 1, a, b + 1, b); chartOf.push("boot", "boot"); }
  return { positions, normals, uv, indices, chartOf };
}

/** Cords laid on: thin tubes that share one small strip of the picture. */
function addLaces(net, form, m, fine) {
  const f = form.distance, ribs = fine ? 6 : 4, on = (x, y, lift) => { const p = out(f, 0, y, y > 0.09 * m.s ? 0.2 * form.L : 0.3 * form.L, 0, 1), q = [x, y, p[2]]; for (let k = 0; k < 12; k += 1) { const d = f(...q), n = slope(f, ...q, 0.001); for (let i = 0; i < 3; i += 1) q[i] -= n[i] * d * (i === 0 ? 0.2 : 0.8); } const n = slope(f, ...q, 0.002); return q.map((v, i) => v + n[i] * lift); };
  for (const { line, thick } of laces(form, m, on)) {
    const first = net.positions.length / 3;
    line.forEach((p, k) => {
      const a = line[max(0, k - 1)], b = line[min(line.length - 1, k + 1)], d = b.map((v, i) => v - a[i]), l = hypot(...d) || 1, [x, y, z] = d.map((v) => v / l), side = hypot(z, y) > 0.05 ? [0, z / hypot(z, y), -y / hypot(z, y)] : [0, 1, 0], up = [y * side[2] - z * side[1], z * side[0] - x * side[2], x * side[1] - y * side[0]];
      for (let r = 0; r <= ribs; r += 1) { const t = (r / ribs) * 2 * PI, n = [0, 1, 2].map((i) => side[i] * cos(t) + up[i] * sin(t)); net.positions.push(...p.map((v, i) => v + n[i] * thick)); net.normals.push(...n); net.uv.push(0.02 + (0.9 * k) / (line.length - 1), 0.965 + (0.025 * r) / ribs); }
    });
    for (let k = 0; k < line.length - 1; k += 1) for (let r = 0; r < ribs; r += 1) { const a = first + k * (ribs + 1) + r, b = a + ribs + 1; net.indices.push(a, a + 1, b + 1, a, b + 1, b); net.chartOf.push("lace", "lace"); }
  }
}

/** Both shoes as meshes; the right one is the left one's mirror and shares its pictures. */
export function boots(person, look, finish, { size = 512, fine = false } = {}) {
  const m = person.measure, { s } = m, form = shoeForm(m, shoeOf(look)), net = shoeNet(form, m, fine ? { around: 48, rows: 20 } : { around: 32, rows: 12 });
  addLaces(net, form, m, fine);
  const mesh = addTangents({ positions: Float32Array.from(net.positions), normals: Float32Array.from(net.normals), uv: Float32Array.from(net.uv), indices: Uint32Array.from(net.indices), chartOf: net.chartOf });
  // The bake asks for a head's marks only to find the eyes; a shoe has none.
  const field = { distance: form.distance, centre: [0, 9, 0], H: 1, marks: person.field.marks }, lines = shoeLines(form, m, look);
  const paint = (x, y, z, chart) => { const l = lines(x, y, z, chart), u = z / form.L; return finish(x, y, z, l.colour, l.cloth, l, { dirt: 0.32 * min(1, max(0, 1 - y / (0.05 * s))), worn: chart === "lace" ? 0 : 0.22 * min(1, max(0, (u - 0.82) * 5)) + 0.12 * min(1, max(0, (0.1 - u) * 8)) }); };
  const maps = bakeSkin(mesh, field, paint, { size, cloth: true, formSize: min(fine ? 512 : 320, size) }), { ankle } = m.joints, turn = 0.16;
  const place = (side) => {
    const P = new Float32Array(mesh.positions.length), N = new Float32Array(P.length), T = Float32Array.from(mesh.tangents), c = cos(turn), n = sin(turn);
    const spin = (x, z) => [c * x + n * z, -n * x + c * z];
    for (let i = 0; i < P.length; i += 3) {
      const [x, z] = spin(mesh.positions[i], mesh.positions[i + 2] - 0.21 * form.L), [a, b] = spin(mesh.normals[i], mesh.normals[i + 2]), k = (i / 3) * 4, [t, w] = spin(mesh.tangents[k], mesh.tangents[k + 2]);
      P.set([side * (x + ankle[0]), mesh.positions[i + 1], z + ankle[2]], i); N.set([side * a, mesh.normals[i + 1], b], i);
      T[k] = side * t; T[k + 2] = w; T[k + 3] *= side;
    }
    const I = side > 0 ? mesh.indices : mesh.indices.map((_, i, l) => l[i - (i % 3) + [0, 2, 1][i % 3]]);
    return { positions: P, normals: N, tangents: T, uv: mesh.uv, indices: I, map: maps.colour, normalMap: maps.normal, roughMap: maps.orm, kind: "wear", name: side > 0 ? "boot_l" : "boot_r", shine: 0.024 };
  };
  return [place(1), place(-1)];
}
