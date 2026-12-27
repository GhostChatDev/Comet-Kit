// A checked pixel recipe -> pictures. No DOM and no files: the page and the tools both use this.
import { colourOf, forPart } from "./rules.mjs";

const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const light = (c, k) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * k))));

function speckle(x, y, seed) {
  let h = Math.imul(x + 1024, 73856093) ^ Math.imul(y + 1024, 19349663) ^ Math.imul(seed, 2654435761);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return [-1, 0, 0, 1][(h ^ (h >>> 13)) & 3];
}

/** Call put(x, y, letter) for every pixel a part covers, before moves and copies. */
function covered(part, put) {
  if (part.shape === "rect" || part.shape === "ellipse") {
    const [x0, y0] = part.at, [w, h] = part.size, r = part.round ?? 0;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (part.shape === "ellipse") {
          const dx = (x + 0.5 - w / 2) / (w / 2), dy = (y + 0.5 - h / 2) / (h / 2);
          if (dx * dx + dy * dy > 1.05) continue;
        } else if (r) {
          const cx = Math.min(x, w - 1 - x), cy = Math.min(y, h - 1 - y);
          if (cx < r && cy < r && (r - cx - 0.5) ** 2 + (r - cy - 0.5) ** 2 > r * r) continue;
        }
        put(x0 + x, y0 + y);
      }
    }
  } else if (part.shape === "line") {
    const wide = part.width ?? 1, back = Math.floor((wide - 1) / 2);
    for (let i = 0; i + 1 < part.points.length; i += 1) {
      const [ax, ay] = part.points[i], [bx, by] = part.points[i + 1];
      const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1);
      for (let s = 0; s <= steps; s += 1) {
        const x = Math.round(ax + ((bx - ax) * s) / steps), y = Math.round(ay + ((by - ay) * s) / steps);
        for (let j = 0; j < wide; j += 1) for (let k = 0; k < wide; k += 1) put(x - back + k, y - back + j);
      }
    }
  } else if (part.shape === "polygon") {
    const xs = part.points.map((p) => p[0]), ys = part.points.map((p) => p[1]);
    for (let y = Math.min(...ys); y < Math.max(...ys); y += 1) {
      for (let x = Math.min(...xs); x < Math.max(...xs); x += 1) {
        let inside = false; // even-odd rule, tested at the middle of the pixel
        part.points.forEach(([ax, ay], i) => {
          const [bx, by] = part.points[(i + 1) % part.points.length];
          if ((ay > y + 0.5) !== (by > y + 0.5) && x + 0.5 < ax + ((bx - ax) * (y + 0.5 - ay)) / (by - ay)) inside = !inside;
        });
        if (inside) put(x, y);
      }
    }
  } else {
    part.rows.forEach((row, y) => [...row].forEach((letter, x) => {
      if (letter !== "." && letter !== " ") put(part.at[0] + x, part.at[1] + y, letter);
    }));
  }
}

/** One frame as a list of [r, g, b] or null, row by row. */
export function drawFrame(recipe, { view = null, clip = null, frame = 0 } = {}) {
  const [w, h] = recipe.size;
  const palette = recipe.palette ?? {};
  const pixels = Array(w * h).fill(null);
  const anim = clip === null ? {} : recipe.clips[clip];
  for (const part of recipe.parts) {
    if (view !== null && part.in && !part.in.includes(view)) continue;
    if (forPart(anim.hide, part.name)?.includes(frame)) continue;
    const [mx, my] = forPart(anim.move, part.name)?.[frame] ?? [0, 0];
    const { count = 1, step = [0, 0] } = part.repeat ?? {};
    covered(part, (x, y, letter) => {
      const base = part.cut ? null : rgbOf(colourOf(letter ? part.key[letter] : part.colour, palette));
      const colour = base && part.noise ? light(base, 1 + part.noise * speckle(x, y, part.seed ?? 0)) : base;
      for (let n = 0; n < count; n += 1) {
        for (const flipped of part.mirror ? [false, true] : [false]) {
          let px = x + step[0] * n;
          if (flipped) px = w - 1 - px;
          px += mx;
          let py = y + step[1] * n + my;
          if (recipe.tile) { px = ((px % w) + w) % w; py = ((py % h) + h) % h; }
          if (px >= 0 && py >= 0 && px < w && py < h) pixels[py * w + px] = colour;
        }
      }
    });
  }
  return finish(recipe, pixels, w, h, palette);
}

/** Light from the upper left, then the outline. */
function finish(recipe, pixels, w, h, palette) {
  const at = (p, x, y) => {
    if (recipe.tile) return p[(((y % h) + h) % h) * w + (((x % w) + w) % w)];
    return x < 0 || y < 0 || x >= w || y >= h ? null : p[y * w + x];
  };
  let out = pixels;
  if (recipe.shade) {
    out = pixels.map((c, i) => {
      if (!c) return null;
      const x = i % w, y = Math.floor(i / w);
      if (!at(pixels, x, y - 1) || !at(pixels, x - 1, y)) return light(c, 1.2);
      if (!at(pixels, x, y + 1) || !at(pixels, x + 1, y)) return light(c, 0.76);
      return c;
    });
  }
  if (recipe.outline === undefined) return out;
  const fixed = recipe.outline === "dark" ? null : rgbOf(colourOf(recipe.outline, palette));
  return out.map((c, i) => {
    if (c) return c;
    const x = i % w, y = Math.floor(i / w);
    const near = at(out, x, y + 1) ?? at(out, x + 1, y) ?? at(out, x - 1, y) ?? at(out, x, y - 1);
    return near ? fixed ?? light(near, 0.36) : null;
  });
}
