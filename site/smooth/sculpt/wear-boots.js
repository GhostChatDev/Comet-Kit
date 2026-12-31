// A pair of laced boots: one form of its own, seen from a point inside it, so its net is a plain
// globe of rows and columns with a plain flat layout. Baked like the rest.
import { smin } from "./body-loft.js";
import { slope } from "./body-field.js";
import { bakeSkin } from "./skin-bake.js";
import { addTangents } from "../tangents.js";
import { bootLines } from "./wear-lines.js";

const { max, min, sqrt, hypot, sin, cos, PI, exp } = Math;

const ell = (x, y, z, a, b, c) => { const u = x / a, v = y / b, w = z / c, k = sqrt(u * u + v * v + w * w); return k < 1e-6 ? -min(a, b, c) : (k * (k - 1)) / hypot(u / a, v / b, w / c); };
const rod = (x, y, z, a, b, r1, r2) => {
  const by = b[0] - a[0], bz = b[1] - a[1], t = min(1, max(0, ((y - a[0]) * by + (z - a[1]) * bz) / (by * by + bz * bz)));
  return hypot(x, y - a[0] - by * t, z - a[1] - bz * t) - (r1 + (r2 - r1) * t);
};

/** The left boot's distance; z is counted from the back of the heel, x from the boot's middle. */
export function bootForm(m) {
  const { s, foot } = m, L = foot.long * 1.1, W = foot.wide * 1.04, shaft = m.w.leg * 0.4 + 0.013 * s, top = 0.028 * s;
  const upper = (x, y, z) => {
    // The ball lies a little to the inside, as feet do.
    const X = x - 0.1 * W * sin((z / L) * PI);
    let d = ell(X, y - 0.048 * s, z - 0.2 * L, W * 0.84, 0.05 * s, 0.2 * L);
    d = smin(d, ell(X, y - 0.04 * s, z - 0.7 * L, W * 1.0, 0.045 * s, 0.295 * L), 0.05 * s);
    d = smin(d, rod(X, y, z, [0.115 * s, 0.2 * L], [0.05 * s, 0.6 * L], 0.036 * s, 0.034 * s), 0.035 * s);
    d = smin(d, rod(X * (0.036 * s + 0.004) / shaft * 1.1, y, z, [0.07 * s, 0.21 * L], [0.2 * s, 0.19 * L], 0.04 * s, 0.042 * s), 0.02 * s);
    // Creases where the boot bends at the ball of the foot.
    d += 0.0016 * s * exp(-(((z - 0.55 * L) / (0.07 * L)) ** 2)) * sin((z / s) * 420 + X * 60) * min(1, max(0, (y - 0.05 * s) / (0.02 * s)));
    return d;
  };
  const distance = (x, y, z) => {
    const out = upper(x, 0.046 * s, z) - 0.006 * s, arch = 0.01 * s * exp(-(((z - 0.36 * L) / (0.09 * L)) ** 2));
    return smin(max(upper(x, y, z), top * 0.7 - y), max(out, y - top, arch - y), 0.0022 * s);
  };
  return { distance, L, W, top, eye: [0, 0.052 * s, 0.3 * L] };
}

const bootPaint = (form, m, look, finish) => (x, y, z) => {
  const sole = y < form.top * 1.02, u = z / form.L;
  return finish(x, y, z, sole ? look.soles : look.boots, sole ? "sole" : "boot", bootLines(u, y, x, x, z, m), {
    dirt: 0.5 * min(1, max(0, 1 - y / (0.055 * m.s))), worn: 0.3 * min(1, max(0, (u - 0.78) * 5)) + 0.12 * min(1, max(0, (0.12 - u) * 8)),
  });
};

/** Both boots as meshes; the right one is the left one's mirror and shares its pictures. */
export function boots(person, look, finish, { size = 512, around = 36, rows = 26 } = {}) {
  const m = person.measure, form = bootForm(m), f = form.distance, [, cy, cz] = form.eye;
  const positions = [], normals = [], uv = [], indices = [];
  // From nearly straight up (hidden in the trousers) to straight down (on the ground).
  for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= around; i += 1) {
    const v = j / rows, up = PI * (0.1 + 0.9 * v), a = (i / around) * 2 * PI + PI;
    const d = [sin(up) * sin(a), cos(up), sin(up) * cos(a)];
    let t = 0.01, step = 0;
    while (t < 0.4 && step < 200) { const q = f(d[0] * t, cy + d[1] * t, cz + d[2] * t); if (q > 0) break; t += max(0.0006, -q * 0.6); step += 1; }
    let lo = max(0, t - 0.02), hi = t;
    for (let k = 0; k < 14; k += 1) { const q = (lo + hi) / 2; if (f(d[0] * q, cy + d[1] * q, cz + d[2] * q) > 0) hi = q; else lo = q; }
    const p = [d[0] * lo, cy + d[1] * lo, cz + d[2] * lo];
    positions.push(...p); normals.push(...slope(f, ...p, 0.002)); uv.push(0.01 + (0.98 * i) / around, 0.01 + 0.98 * v);
  }
  const at = (i, j) => j * (around + 1) + i;
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < around; i += 1) indices.push(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i + 1, j));
  const mesh = addTangents({ positions: Float32Array.from(positions), normals: Float32Array.from(normals), uv: Float32Array.from(uv), indices: Uint32Array.from(indices), chartOf: Array(indices.length / 3).fill("boot") });
  // The bake asks for a head's marks only to find the eyes; a boot has none.
  const field = { distance: f, centre: [0, 9, 0], H: 1, marks: person.field.marks };
  const maps = bakeSkin(mesh, field, bootPaint(form, m, look, finish), { size, cloth: true });
  const { ankle } = m.joints, turn = 0.16;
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
