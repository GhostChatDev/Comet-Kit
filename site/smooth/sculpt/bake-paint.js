// Smart masks, as a studio paints: what is there (material), how it is bent (worn edges, dirt
// in hollows), how open it is, what faces the sky, and large soft changes over all of it.
import { noise, smooth } from "./bake-noise.js";
import { SKIN, STEEL, BRASS, LEATHER, CLOTH, HORN } from "./bake-fine.js";

const { abs, max, min } = Math;

/** Into `c`: red, green, blue (0..255), rough and metal (0..1). `at` is what the bake found. */
export function paint(at, x, y, z, nx, ny, nz, c) {
  const set = (r, g, b, rough, metal) => { c[0] = r; c[1] = g; c[2] = b; c[3] = rough; c[4] = metal; };
  const mix = (r, g, b, k, rough = c[3], metal = c[4]) => {
    if (k <= 0) return;
    if (k > 1) k = 1;
    c[0] += (r - c[0]) * k; c[1] += (g - c[1]) * k; c[2] += (b - c[2]) * k; c[3] += (rough - c[3]) * k; c[4] += (metal - c[4]) * k;
  };
  const wide = noise(x * 4.3, y * 4.3, z * 4.3), mid = noise(x * 13, y * 13, z * 13), fine = noise(x * 57, y * 57, z * 57), speck = noise(x * 170, y * 170, z * 170);
  const hollow = at.hollow, edge = at.edge;
  if (at.mat === SKIN) {
    // Dark along the back, green on the flanks, sand under the throat and belly.
    const back = smooth(0.1, -0.75, nz) * smooth(-0.2, 0.3, ny + 0.35);
    set(52, 104, 82, 0.52, 0);
    mix(27, 52, 55, back * 0.85 + smooth(0.55, 0.8, wide) * 0.6);
    mix(96, 128, 74, smooth(0.5, 0.75, mid) * 0.55);
    mix(188, 156, 104, at.belly * 0.97 + (y > 1.5 && y < 1.66 ? smooth(1.645, 1.62, y) * smooth(-0.1, 0.4, nz) : 0), 0.52);
    const k = 0.84 + 0.32 * at.id;
    c[0] *= k; c[1] *= k; c[2] *= k;
    mix(20, 30, 27, (1 - smooth(0.02, 0.42, at.h01)) * 0.72 * (1 - at.belly * 0.6), 0.72);
    mix(140, 166, 116, smooth(0.75, 1, at.h01) * 0.16 * (1 - at.belly), 0.42);
    mix(172, 116, 60, smooth(0.78, 0.9, fine) * smooth(0.45, 0.7, mid) * 0.5 * (1 - at.belly));
    mix(44, 20, 18, at.line, 0.4);
    c[3] += (speck - 0.5) * 0.12;
  } else if (at.mat === STEEL || at.mat === BRASS) {
    const brass = at.mat === BRASS;
    if (brass) set(160, 122, 68, 0.34, 1); else set(92, 98, 112, 0.36, 1);
    mix(brass ? 128 : 58, brass ? 94 : 62, brass ? 52 : 78, smooth(0.45, 0.75, wide), c[3] + 0.08);
    c[3] += (mid - 0.5) * 0.28 + (speck - 0.5) * 0.08;
    // Tarnish in patches, then the edges rubbed bright.
    mix(brass ? 74 : 92, brass ? 92 : 62, brass ? 66 : 44, smooth(0.62, 0.82, mid * 0.6 + fine * 0.4) * (brass ? 0.45 : 0.6), 0.62, 0.45);
    mix(brass ? 244 : 196, brass ? 206 : 196, brass ? 128 : 198, smooth(0.28, 0.75, edge + (fine - 0.5) * 0.9) * 0.95, 0.2, 1);
    mix(222, 218, 210, at.cut * 1.3, 0.22, 1);
    mix(34, 24, 17, max(at.line * 0.85, hollow * (0.55 + fine * 0.5), smooth(0.85, 0.45, at.ao) * (0.3 + mid * 0.7)), 0.72, 0.25);
    if (at.sign > 0 && at.sign < 0.6) mix(30, 20, 12, 0.7, 0.7, 0.3);
    if (at.rivet > 0) mix(60, 40, 22, smooth(0.55, 0.15, at.rivet), 0.6, 0.6);
  } else if (at.mat === LEATHER) {
    set(94, 52, 31, 0.58, 0);
    mix(54, 29, 20, smooth(0.4, 0.75, wide * 0.5 + mid * 0.5), 0.5);
    c[3] += (speck - 0.5) * 0.18;
    mix(166, 116, 74, smooth(0.25, 0.7, edge + (fine - 0.5) * 0.9), 0.42);
    mix(132, 88, 56, at.cut * 0.45 * smooth(0.45, 0.6, mid), 0.7);
    mix(24, 13, 8, max(at.line, hollow * 0.8), 0.75);
    mix(206, 182, 138, at.stitch * (0.65 + 0.35 * fine), 0.8);
  } else if (at.mat === CLOTH) {
    set(116, 33, 44, 0.9, 0);
    mix(78, 20, 38, smooth(0.4, 0.7, wide));
    mix(146, 54, 48, smooth(0.55, 0.8, mid) * 0.6);
    const k = 1 + at.weave * 0.06 + (speck - 0.5) * 0.14;
    c[0] *= k; c[1] *= k; c[2] *= k;
    mix(180, 138, 68, max(at.hem, at.sign) * 0.95, 0.42, 0.75);
    mix(214, 186, 132, at.stitch, 0.75);
    mix(190, 120, 108, edge * 0.45 * smooth(0.4, 0.7, fine));
    mix(40, 12, 18, hollow * 0.7);
    mix(104, 82, 62, smooth(0.78, 0.6, y) * smooth(0.35, 0.75, mid * 0.6 + fine * 0.4) * 0.65, 0.95);
  } else if (at.mat === HORN) {
    set(206, 190, 150, 0.36, 0);
    mix(172, 138, 94, smooth(0.35, 0.75, at.id), 0.45);
    mix(56, 36, 24, smooth(0.9, 0.55, at.ao) + at.line * 0.45, 0.6);
    mix(236, 226, 196, edge * 0.5);
  } else {
    // The eye: amber with a slit, looking forward and a little out.
    const s = x < 0 ? -1 : 1, u = nx * 0.8 - s * nz * 0.6, v = ny, f = s * nx * 0.6 + nz * 0.8, r = Math.hypot(u, v);
    set(232, 164, 30, 0.05, 0);
    mix(150, 58, 12, smooth(0.25, 0.8, r + (noise(u * 30, v * 30, 1) - 0.5) * 0.3));
    mix(28, 14, 8, smooth(0.7, 0.85, r));
    if (f > 0) mix(8, 4, 4, smooth(0.17, 0.11, abs(u) / max(0.2, 1 - v * v * 1.5)) * smooth(0.72, 0.6, abs(v)));
    return;
  }
  // Dust from above, mud at the feet.
  mix(150, 134, 108, smooth(0.55, 0.95, ny) * smooth(0.45, 0.75, mid * 0.5 + fine * 0.5) * (at.mat === SKIN ? 0.16 : 0.34), min(1, c[3] + 0.3), c[4] * 0.5);
  mix(96, 76, 52, smooth(0.42, 0.03, y + (mid - 0.5) * 0.25) * 0.6 * (0.4 + speck * 0.9), 0.9, c[4] * 0.4);
}
