// Felted cloth: a fine crossed weave, fuzz, worn patches, seams and stitches, and the
// shade that gathers under the flaps.
import { wave, normalsFrom } from "./hair-picture.js";
import { random } from "./hair-flow.js";

const { min, max, abs, sin, PI, floor, exp } = Math;

export const CLOTH = { Tamsin: [118, 119, 86], Bram: [112, 83, 61], Ines: [93, 97, 114], Ozren: [116, 84, 76], Noor: [166, 122, 75], Kofi: [86, 114, 116] };

/** One cloth picture. seams(u, v) -> distance in pixels to a seam, shade(u, v) -> 0..1 light. */
export function cloth(colour, { w = 1024, h = 512, round = 900, tall = 200, seams, shade, wear, worn = 0.06, seed = 5 } = {}) {
  const rgba = new Uint8Array(w * h * 4), orm = new Uint8Array(w * h * 4), height = new Float32Array(w * h), r = random(seed);
  const big = wave(9, seed + 1), big2 = wave(7, seed + 2), mid = wave(47, seed + 3), mid2 = wave(31, seed + 4);
  const fuzz = Float32Array.from({ length: w * h }, () => r() - 0.5);
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const u = (i + 0.5) / w, v = (j + 0.5) / h, at = j * w + i;
    // Millimetres over the cloth, so the threads are the same size everywhere.
    const x = u * round, y = v * tall;
    const thread = sin((x + y * 0.25 + 1.5 * mid(y / 37)) * ((2 * PI) / 2.6)) * sin((y - x * 0.2 + 1.5 * mid2(x / 41)) * ((2 * PI) / 2.6));
    const soft = (fuzz[at] + fuzz[j * w + ((i + 1) % w)] + fuzz[((j + 1) % h) * w + i]) / 3;
    const patch = (big(u * 3 + big2(v * 2)) + big2(v * 1.7 + big(u * 2)) - 1) * worn + (mid(u * 5 + mid2(v * 3)) * mid2(v * 4 + mid(u * 7)) - 0.25) * worn * 1.1;
    let k = 1 + thread * 0.055 + fuzz[at] * 0.1 + soft * 0.09 + patch;
    let z = thread * 0.35 + soft * 1.6 + fuzz[at] * 0.5;
    const d = seams ? seams(u, v) : null;
    if (d) {
      const [off, along] = d;
      // A groove, and a row of stitches beside it.
      if (abs(off) < 1.6) { k *= 0.72; z -= 1.8 * (1 - abs(off) / 1.6); }
      const stitch = abs(abs(off) - 5) < 1.3 && (along % 7) < 4.6;
      if (stitch) { k *= 1.2; z += 1; } else if (abs(abs(off) - 5) < 1.8) k *= 0.9;
    }
    const lit = shade ? shade(u, v) : 1, rub = wear ? wear(u, v) : 0;
    k *= lit * (1 + 0.22 * rub * (0.5 + mid(u * 11)));
    // Shade, roughness (a rubbed edge shines a little more), no metal.
    orm.set([255 * min(1, lit), 255 * min(1, 0.94 - 0.2 * rub - 0.5 * max(0, patch)), 0, 255], at * 4);
    rgba.set([min(255, colour[0] * k), min(255, colour[1] * k), min(255, colour[2] * k), 255], at * 4);
    height[at] = z;
  }
  return { map: { w, h, rgba }, normalMap: normalsFrom(height, w, h, 0.55), roughMap: { w, h, rgba: orm } };
}

/** The yoke: shoulder seams, a seam across the back, and shade below the flaps' edge. */
export function yokeCloth(colour, lines, { size = 1024, worn } = {}) {
  const w = size, h = size / 2, edgeAt = (u) => { const x = u * lines.length, i = floor(x) % lines.length, k = x - floor(x); return lines[i].edge * (1 - k) + lines[(i + 1) % lines.length].edge * k; };
  return cloth(colour, {
    w, h, worn, tall: 240,
    seams: (u, v) => {
      const shoulder = min(abs(u - 0.26), abs(u - 0.74)) * w, back = abs(u - 0.5) < 0.22 ? abs(v - 0.62) * h : 1e9;
      return shoulder < back ? [shoulder, v * h] : [back, u * w];
    },
    // The V between the flaps is open to the light.
    shade: (u, v) => { const e = edgeAt(u), open = min(1, max(0, (min(u, 1 - u) - 0.012) / 0.03)); return 1 - open * (v < e ? 0.5 : 0.55 * exp(-(v - e) / 0.07)); },
  });
}

/** The collar and band: stitches a little inside the edge, darker underneath. */
export function collarCloth(colour, { size = 1024, worn } = {}) {
  const w = size, h = size / 4;
  return cloth(colour, {
    w, h, worn, round: 520, tall: 110, seed: 8,
    seams: (u, v) => [abs(v - 0.515) * h + 5, u * w],
    // The rim of the flap and the crest of the fold are rubbed pale.
    wear: (u, v) => max(0, 1 - abs(v - 0.625) / 0.045, 0.7 - abs(v - 0.12) / 0.05),
    shade: (u, v) => (v > 0.665 && v < 0.77 ? 0.6 : v > 0.93 ? 0.75 : v > 0.77 ? 0.9 : v < 0.06 ? 0.85 : 1),
  });
}

/** The placket: stitched down both sides. */
export const lapCloth = (colour, { size = 512, worn } = {}) => cloth(colour, {
  w: size, h: size / 4, worn, round: 180, tall: 34, seed: 9,
  seams: (u, v) => [min(abs(v - 0.1), abs(v - 0.9)) * (size / 4) + 3, u * size],
  shade: (u, v) => (v > 0.86 ? 0.82 : 1),
});
