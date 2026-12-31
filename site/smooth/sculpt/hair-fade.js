// Where short hair grows: full above one drawn line, none below another, and a fade in between that
// lives in the skin; sharp and a little ragged only over the brow.
import { wave } from "./hair-picture.js";

const { min, max, abs } = Math;
const ease = (t) => { const k = min(1, max(0, t)); return k * k * (3 - 2 * k); };

/** el at az on a line of [az, el] points, given for -180..180 or for one side only. */
export function read(line, az) {
  const x = line[0][0] < -1 ? az : abs(az);
  let i = 0;
  while (i < line.length - 2 && line[i + 1][0] < x) i += 1;
  const [p, q] = [line[i], line[i + 1]];
  return p[1] + (q[1] - p[1]) * min(1, max(0, (x - p[0]) / (q[0] - p[0] || 1)));
}

/** fade: { full, none } lines. -> { cover, edge }: 0..1 at az, el, and the line of the full hair. */
export function fadeOf({ full, none, brow = 46 }) {
  const jag = wave(97, 5), jag2 = wave(41, 9);
  const rag = (az) => (abs(az) < brow + 6 ? ((jag(az / 360 + 0.5) - 0.5) * 2.2 + (jag2(az / 360 + 0.5) - 0.5) * 2) : 0);
  const cover = (az, el) => {
    const hi = read(full, az) + rag(az), lo = min(hi - 0.8, read(none, az));
    return ease((el - lo) / (hi - lo)) ** 0.85;
  };
  return { cover, edge: (az) => read(full, az) + rag(az), low: (az) => read(none, az) };
}

/** Thin shells over the close hair, cut out higher and higher: the soft pile of a crop. */
export function pile(S, F, layer, { fade, colours, tight = false, detail = 1, long = 0.02, least = 0.004 }) {
  const fine = detail > 0.6, count = fine ? 3 : 1, across = fine ? 72 : 30, along = fine ? 20 : 7, w = fine ? 1024 : 384, h = w;
  const elAt = (az, t) => 88 - t * (88 - (fade.edge(az) - 3 - max(0, fade.edge(az) - fade.low(az) - 6) * 0.9 * min(1, max(0, (abs(az) - 46) / 12)))), rgba = new Uint8Array(w * h * 4), tall = new Float32Array(w * h);
  // Hairs seen from above: short strokes lying forward, or tight little curls.
  let s = 17;
  const r = () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) >>> 0; return s / 4294967296; };
  for (let n = 0; n < (w * h) / (tight ? 9 : 16); n += 1) {
    const x = r() * w, y = r() * h, top = 0.35 + 0.65 * r(), long2 = tight ? 2.2 : w * (0.012 + 0.014 * r()), lean = (r() - 0.5) * 0.7;
    for (let k = 0; k <= long2; k += 1) {
      const X = Math.floor(x + k) % w, Y = Math.floor(y + k * lean + (tight ? r() * 2 : 0) + h) % h, a = Y * w + X;
      tall[a] = max(tall[a], top * (tight ? 1 : 0.6 + 0.4 * (k / long2)));
    }
  }
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const k = y * w + x, az = ((y + 0.5) / h) * 360 - 180, t = (x + 0.5) / w, c = fade.cover(az, elAt(az, t)), v = tall[k];
    const tone = min(1, 0.3 + v * 0.5);
    for (let a = 0; a < 3; a += 1) rgba[k * 4 + a] = tone < 0.7 ? colours[0][a] + ((colours[1][a] - colours[0][a]) * tone) / 0.7 : colours[1][a] + ((colours[2][a] - colours[1][a]) * (tone - 0.7)) * 1.2;
    rgba[k * 4 + 3] = v > 1 - 0.8 * c ** 3.2 - 0.2 * c ** 12 ? 255 * (0.45 + 0.55 * v) : 0;
  }
  const pic = { map: { w, h, rgba } };
  return Array.from({ length: count }, (_, i) => {
    const mesh = layer(), f = (i + 1) / count;
    const rows = Array.from({ length: along + 1 }, (_, j) => Array.from({ length: across }, (_, n) => {
      const az = (n / across) * 360 - 180, el = elAt(az, j / along), c = fade.cover(az, el), d = S.point(az, el, max(abs(az) < 46 ? least : 0.004, S.thick(az, el)) * min(1, max(0.1, (c - 0.55) * 2.2)) + long * f * c);
      return F.world(d);
    }));
    mesh.grid(rows, (n, j) => [j / along, n / across], (p) => mesh.outOfHead(p), true);
    return { ...mesh.done(), ...pic, alphaTest: 0.66 + 0.2 * f, layer: i };
  });
}
