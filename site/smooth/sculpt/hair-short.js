// Cropped hair: thin shells one over another, each cut out higher up, fading into the skin.
import { wave, mixed, normalsFrom } from "./hair-picture.js";
import { random, ORIGIN } from "./hair-flow.js";
import { hairline, DEG } from "./hair-base.js";

const { min, max, abs, sin, cos, PI, floor, atan2, asin, hypot } = Math;

const SHORT = {
  crop: { line: [[0, 34], [14, 34.5], [33, 32], [45, 30], [52, 22], [58, 13], [66, -4], [75, -14], [81, 11], [100, 16], [118, 4], [140, -16], [180, -28]], rag: 2.2, top: 0.04, front: 0.03, side: 0.014 },
  coils: { line: [[0, 34], [30, 32.5], [46, 31], [52, 29], [55, 17], [61, 9], [68, -10], [76, -14], [82, 11], [100, 16], [118, 4], [140, -16], [180, -28]], rag: 0.6, top: 0.05, front: 0.038, side: 0.016 },
};

const step = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How dense and how long the short hair is at a scalp angle: cover 0..1, long in head units. */
export function cropMap(style, solved = null) {
  const S = SHORT[style] || SHORT.crop, line = solved ? lineOf(solved) : hairline(S.line), jag = wave(83, 5), jag2 = wave(31, 9);
  const edge = (az) => line(az) + (abs(az) < 50 ? (jag(az / 360 + 0.5) - 0.5) * S.rag + (jag2(az / 360 + 0.5) - 0.5) * S.rag : 0);
  const at = (az, el) => {
    const a = abs(az), low = edge(az), side = step(46, 60, a), back = step(120, 165, a);
    // Sharp over the brow; at the temples and the nape it thins out over a wide band.
    const soft = 1.2 + 24 * side * (1 - 0.3 * back) + 30 * back;
    let cover = step(low - 1, low + soft, el);
    if (side > 0 && el > low - 1) cover = max(cover * (0.35 + 0.65 * step(low, 34, el)), 0.12 * side);
    const high = step(22, 42, el), ahead = 1 - step(30, 75, a);
    const long = solved ? min(0.07, max(S.side * 0.7, solved.thick(az, el))) : S.side + (S.top - S.side) * high + (S.front - S.top) * ahead * step(20, 34, el) * (1 - step(52, 75, el));
    return { cover, long: long * (0.35 + 0.65 * step(low, low + soft + 14, el)) };
  };
  return { at, edge };
}

/** The hairline the solver found: at each az the lowest angle that still grows, from the crown down. */
function lineOf(solved) {
  const low = [];
  for (let az = -180; az < 180; az += 3) {
    let el = 80;
    while (el > -60 && solved.cover(az, el - 1) > 0.5) el -= 1;
    low.push(el);
  }
  return (az) => {
    const x = ((((az + 180) / 3) % 120) + 120) % 120, i = floor(x), k = x - i;
    return low[i] * (1 - k) + low[(i + 1) % 120] * k;
  };
}

// Hairs as they look from above: alpha is how high the hair stands at that spot.
function picture(map, colours, style, size, angles) {
  const w = size, h = size, rgba = new Uint8Array(w * h * 4), height = new Float32Array(w * h), r = random(17);
  const tall = new Float32Array(w * h);
  if (style === "coils") {
    // Small tight curls in a jittered grid, each a little dome.
    const cell = Math.round(size / 160);
    for (let cy = 0; cy < h; cy += cell) for (let cx = 0; cx < w; cx += cell) {
      const px = cx + r() * cell, py = cy + r() * cell, rad = cell * (0.55 + 0.4 * r()), top = 0.45 + 0.55 * r();
      for (let y = floor(py - rad); y <= py + rad; y += 1) for (let x = floor(px - rad); x <= px + rad; x += 1) {
        const d = hypot(x - px, y - py) / rad;
        if (d < 1) { const i = (((y % h) + h) % h) * w + (((x % w) + w) % w); tall[i] = max(tall[i], top * (1 - 0.55 * d * d)); }
      }
    }
  } else {
    // Short strokes, lying from the crown towards the hairline.
    for (let n = 0; n < size * size / 14; n += 1) {
      const px = r() * w, py = r() * h, len = size * (0.016 + 0.022 * r()), lean = (r() - 0.5) * 0.45, top = 0.4 + 0.6 * r();
      for (let k = 0; k <= len; k += 1) {
        const x = (floor(px + k) % w + w) % w, y = (floor(py + k * lean) % h + h) % h, tip = top * (0.55 + 0.45 * (k / len));
        for (const [dy, f] of [[0, 1], [1, 0.8]]) { const i = ((y + dy) % h) * w + x; tall[i] = max(tall[i], tip * f); }
      }
    }
  }
  const patch = wave(41, 3), patch2 = wave(13, 4);
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const at = j * w + i, [az, el] = angles((i + 0.5) / w, (j + 0.5) / h), { cover } = map.at(az, el);
    const t = tall[at], mottle = (patch((j + 0.5) / h + patch2(i / w)) + patch((i + 0.5) / w * 1.7)) / 2;
    const col = mixed(colours[0], mixed(colours[1], colours[2], max(0, t - 0.7) * 2.6), min(1, t * 1.25 + (mottle - 0.5) * 0.5));
    // A thinning side keeps only its tallest hairs; a full crown has next to no gaps.
    const a = cover < 0.02 ? 0 : cover > 0.97 ? max(0.2, t) : t > 1 - cover ? max(0.16, t * (0.4 + 0.6 * cover)) : 0;
    rgba.set([col[0], col[1], col[2], a * 255], at * 4);
    height[at] = t;
  }
  // Hair is matte at the root and a little shiny at its tips; the deep spots are shaded.
  const orm = new Uint8Array(w * h * 4);
  for (let at = 0; at < w * h; at += 1) orm.set([170 + 85 * min(1, height[at]), 200 - 60 * min(1, height[at]), 0, 255], at * 4);
  return { map: { w, h, rgba }, normalMap: normalsFrom(height, w, h, 2.2), roughMap: { w, h, rgba: orm } };
}

/** Shells over the scalp, grown from the crown down to the hairline. */
export function crop(F, out, { style, colours, detail = 1, solved = null }) {
  const map = cropMap(style, solved), across = detail > 0.6 ? 96 : 48, along = detail > 0.6 ? 24 : 12, layers = detail > 0.6 ? 6 : 3;
  // t runs from the crown (0) to a little past the hairline (1).
  const elAt = (az, t) => 89 - t * (89 - (map.edge(az) - 1.5));
  const angles = (x, y) => { const az = y * 360 - 180; return [az, elAt(az, x)]; };
  const skin = [];
  for (let j = 0; j <= along; j += 1) {
    const t = (j / along) ** 0.85;
    skin.push(Array.from({ length: across }, (_, i) => {
      const az = (i / across) * 360 - 180, el = elAt(az, t);
      return { p: F.on(az, el, 0), long: map.at(az, el).long };
    }));
  }
  const pic = picture(map, colours, style, detail > 0.6 ? 1024 : 512, angles);
  return Array.from({ length: layers }, (_, k) => {
    const f = k / (layers - 1), mesh = out.layer();
    const rows = skin.map((row) => row.map(({ p, long }) => {
      const d = [p[0] - ORIGIN[0], p[1] - ORIGIN[1], p[2] - ORIGIN[2]], l = hypot(...d), up = 0.003 + long * f;
      return F.world([p[0] + (d[0] / l) * up, p[1] + (d[1] / l) * up, p[2] + (d[2] / l) * up]);
    }));
    mesh.grid(rows, (i, j) => [(j / along) ** 0.85, i / across], (p) => mesh.outOfHead(p), true);
    return { ...mesh.done(), ...pic, alphaTest: 0.1 + 0.62 * f ** 1.3, layer: k };
  });
}

/** cover 0..1 of cropped hair at a point in head units. */
export function cropCover(style, solved = null) {
  const map = cropMap(style, solved);
  return (h) => {
    const q = [h[0] - ORIGIN[0], h[1] - ORIGIN[1], h[2] - ORIGIN[2]], r = hypot(...q) || 1;
    return map.at(atan2(q[0], q[2]) * DEG, asin(q[1] / r) * DEG).cover;
  };
}
