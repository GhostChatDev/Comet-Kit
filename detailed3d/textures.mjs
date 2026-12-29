// Procedural PBR texture generator for the Detailed 3D Bust maker.
// Outputs baseColor (sRGB PNG), normal (tangent-space +Y PNG), and ORM (AO=R, Roughness=G, Metallic=B PNG).
import { clamp, lerp, smoothstep, fbm, periodicNoise } from "./recipes.mjs";
import { pngBytes } from "../site/png.js";

function toByte(x) {
  return Math.max(0, Math.min(255, Math.round(x * 255)));
}

function linearToSrgb(c) {
  const x = clamp(c, 0, 1);
  return x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055;
}

/** Convert a height field [0..1] into a tangent-space normal map (+Y OpenGL / glTF convention). */
function heightToNormal(height, w, h, strength) {
  const out = new Uint8Array(w * h * 4);
  const at = (x, y) => height[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      // glTF uses +Y up in normal maps (image row 0 = top -> flip sign of dy).
      const nx = -dx, ny = dy, nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      const i = (y * w + x) * 4;
      out[i] = toByte(nx / len * 0.5 + 0.5);
      out[i + 1] = toByte(ny / len * 0.5 + 0.5);
      out[i + 2] = toByte(nz / len * 0.5 + 0.5);
      out[i + 3] = 255;
    }
  }
  return out;
}

/** Generate seamless procedural material maps for one material kind. */
export async function makeMaterialMaps(kind, palette, { size = 256, seed = 101 } = {}) {
  const color = new Uint8Array(size * size * 4);
  const orm = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  let normalStrength = 2.6;

  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const idx = y * size + x;
      let rgb = [0.5, 0.5, 0.5];
      let ao = 1.0, rough = 0.75, metal = 0.0, h = 0.5;

      if (kind === "cloth") {
        // Fine tailored wool/canvas weave + subtle vertical drape shading + delicate stitched hem.
        const freq = 96;
        const warp = Math.sin(u * Math.PI * 2 * freq) * 0.5 + 0.5;
        const weft = Math.sin(v * Math.PI * 2 * freq) * 0.5 + 0.5;
        const checker = ((Math.floor(u * freq) + Math.floor(v * freq)) & 1) ? warp : weft;
        const macro = fbm(u, v, 3, 4, seed);
        const micro = periodicNoise(u, v, 18, seed + 7);
        const hemWear = smoothstep(0.06, 0.0, v) + smoothstep(0.94, 1.0, v);
        const stitchRow = Math.abs(v - 0.07) < 0.006 || Math.abs(v - 0.93) < 0.006;
        const stitchDash = Math.sin(u * Math.PI * 2 * 44) > 0.35;
        const isStitch = stitchRow && stitchDash;
        const grime = smoothstep(0.65, 1.0, v) * 0.18 + (1 - macro) * 0.16;
        const base = palette.cloth;
        const trim = palette.clothTrim;
        rgb = base.map((c, ch) => lerp(c * (0.90 + checker * 0.08 + micro * 0.08 - grime), trim[ch], hemWear * 0.42));
        if (isStitch) rgb = trim.map((c) => Math.min(1, c * 1.24));
        h = 0.48 + checker * 0.07 + micro * 0.08 + macro * 0.06 + (isStitch ? 0.16 : 0);
        ao = clamp(0.86 + macro * 0.12 - grime * 0.28, 0.5, 1);
        rough = clamp(0.86 + (1 - checker) * 0.06 - hemWear * 0.10, 0.62, 0.98);
        normalStrength = 1.35;
      } else if (kind === "leather") {
        // Organic pebbled grain + darker crease lines + oil-rubbed edge sheen.
        const pebble = fbm(u, v, 10, 3, seed + 31);
        const grain = periodicNoise(u, v, 28, seed + 53);
        const band = smoothstep(0.14, 0.0, Math.abs(v - 0.5));
        const edge = smoothstep(0.10, 0.0, Math.min(v, 1 - v));
        const base = palette.leather;
        rgb = base.map((c) => c * (0.76 + pebble * 0.34 + grain * 0.08 + edge * 0.16 - band * 0.12));
        h = 0.4 + pebble * 0.35 + grain * 0.15;
        ao = clamp(0.75 + pebble * 0.25 - band * 0.12, 0.45, 1);
        rough = clamp(0.56 + (1 - pebble) * 0.22 - edge * 0.16, 0.32, 0.88);
        normalStrength = 3.6;
      } else if (kind === "bronze") {
        // Brushed metal + recessed verdigris/tarnish + warm polished edge wear.
        const brush = periodicNoise(u, v * 0.25, 32, seed + 71);
        const pit = fbm(u, v, 8, 4, seed + 97);
        const wear = smoothstep(0.62, 0.88, pit) * 0.7 + smoothstep(0.14, 0.0, Math.min(v, 1 - v)) * 0.45;
        const recess = smoothstep(0.38, 0.12, pit);
        const bright = palette.bronze;
        const dark = palette.bronzeDark;
        rgb = bright.map((c, ch) => {
          const tarnish = lerp(c * (0.85 + brush * 0.22), dark[ch], recess * 0.85);
          return lerp(tarnish, Math.min(1, c * 1.24), clamp(wear, 0, 0.8));
        });
        h = 0.5 + brush * 0.14 + (wear - recess) * 0.22;
        ao = clamp(0.92 - recess * 0.42, 0.4, 1);
        rough = clamp(0.34 + recess * 0.42 - wear * 0.12 + brush * 0.08, 0.18, 0.82);
        metal = clamp(0.92 - recess * 0.35, 0.45, 1.0);
        normalStrength = 2.4;
      } else if (kind === "skin") {
        // Soft painterly skin with subtle cheek warmth and fine pore variation (no harsh noise).
        const soft = fbm(u, v, 6, 3, seed + 131);
        const pore = periodicNoise(u, v, 36, seed + 149);
        const cheek = Math.exp(-(((u - 0.12) / 0.14) ** 2 + ((v - 0.46) / 0.14) ** 2))
          + Math.exp(-(((u - 0.88) / 0.14) ** 2 + ((v - 0.46) / 0.14) ** 2));
        const browShadow = smoothstep(0.62, 0.72, v) * 0.08;
        const base = palette.skin;
        const sh = palette.skinShadow;
        rgb = base.map((c, ch) => {
          const m = lerp(sh[ch], c, 0.72 + soft * 0.28 - browShadow);
          if (ch === 0) return Math.min(1, m + cheek * 0.08);
          return m - cheek * 0.02;
        });
        h = 0.5 + (pore - 0.5) * 0.10 + soft * 0.08;
        ao = clamp(0.92 + soft * 0.08 - browShadow, 0.7, 1);
        rough = clamp(0.56 + (1 - soft) * 0.12, 0.44, 0.76);
        normalStrength = 1.0;
      } else if (kind === "hair") {
        const strand = Math.sin(u * Math.PI * 2 * 52 + fbm(u, v, 4, 2, seed + 17) * 2.5) * 0.5 + 0.5;
        const macro = fbm(u, v, 6, 3, seed + 23);
        const base = palette.hair;
        rgb = base.map((c) => c * (0.72 + strand * 0.44 + macro * 0.14));
        h = 0.35 + strand * 0.5;
        ao = clamp(0.70 + strand * 0.30, 0.45, 1);
        rough = clamp(0.48 + (1 - strand) * 0.24, 0.35, 0.78);
        normalStrength = 3.2;
      } else {
        // Lantern glow / eye dark polish
        const base = kind === "lantern" ? palette.lantern : palette.eye;
        const g = fbm(u, v, 4, 2, seed + 7);
        rgb = base.map((c) => clamp(c * (0.9 + g * 0.2), 0, 1));
        h = 0.5;
        ao = 1;
        rough = kind === "lantern" ? 0.25 : 0.12;
        metal = kind === "lantern" ? 0.0 : 0.05;
        normalStrength = 0.3;
      }

      height[idx] = h;
      const o = idx * 4;
      color[o] = toByte(linearToSrgb(rgb[0]));
      color[o + 1] = toByte(linearToSrgb(rgb[1]));
      color[o + 2] = toByte(linearToSrgb(rgb[2]));
      color[o + 3] = 255;
      orm[o] = toByte(ao);
      orm[o + 1] = toByte(rough);
      orm[o + 2] = toByte(metal);
      orm[o + 3] = 255;
    }
  }

  const normal = heightToNormal(height, size, size, normalStrength);
  const [baseColorPng, normalPng, ormPng] = await Promise.all([
    pngBytes({ rgba: color, width: size, height: size }),
    pngBytes({ rgba: normal, width: size, height: size }),
    pngBytes({ rgba: orm, width: size, height: size }),
  ]);
  return { baseColorPng, normalPng, ormPng };
}
