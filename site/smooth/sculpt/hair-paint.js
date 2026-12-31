// Paints all locks of one head into one picture: strands of the same width everywhere, dark roots,
// lighter lengths, shade where one lock lies over another, ragged roots and tips.
import { wave, ramp, normalsFrom } from "./hair-picture.js";
import { angles } from "./hair-shell.js";
import { ORIGIN } from "./hair-flow.js";
import { strandAt } from "./strands.js";

const { min, max, floor, ceil, sin, cos, PI, exp, sqrt } = Math;
const clamp = (v) => min(1, max(0, v));

/** Places each patch in the picture: columns filled from the top. Returns the size used. */
export function pack(patches, { width, along, across, gap = 3 }) {
  // Pieces of one kind (`share`) lie in one place of the picture: the first is painted for all, and may be painted larger.
  const first = new Map();
  for (const p of patches) if (p.piece.share && !first.has(p.piece.share)) first.set(p.piece.share, p);
  const list = patches.filter((p) => !p.piece.share || first.get(p.piece.share) === p).map((p) => ({ p, w: max(6, ceil(p.long * along * (p.piece.big || 1))), h: max(6, ceil(p.wide * across * (p.piece.big ? 1.2 : 1))) })).sort((a, b) => b.w - a.w || b.h - a.h);
  let x = 0, y = 0, column = 0, tall = 0;
  const limit = max(list.reduce((s, r) => s + (r.w + gap) * (r.h + gap), 0) / width * 1.12, ...list.map((r) => r.h + gap));
  for (const r of list) {
    if (y > 0 && y + r.h > limit) { x += column + gap; y = 0; column = 0; }
    r.p.rect = [x, y, r.w, r.h];
    column = max(column, r.w); y += r.h + gap; tall = max(tall, y);
  }
  for (const p of patches) if (p.piece.share) p.rect = first.get(p.piece.share).rect;
  return { w: x + column + gap, h: tall, painted: new Set(list.map((r) => r.p)) };
}

/** How open each point of each patch lies: neighbours that stand higher round it take light away. */
export function openness(patches) {
  const W = 120, H = 60, top = new Float32Array(W * H);
  const cell = (p) => { const [az, el] = angles(p); return [((az + 180) / 3 + W) % W, min(H - 1, max(0, (el + 90) / 3))]; };
  const out = (p) => sqrt((p[0] - ORIGIN[0]) ** 2 + (p[1] - ORIGIN[1]) ** 2 + (p[2] - ORIGIN[2]) ** 2);
  for (const { rows, piece } of patches) if (!piece.apart) for (let j = 0; j + 1 < rows.length; j += 1) for (let i = 0; i + 1 < rows[0].length; i += 1) for (let q = 0; q < 9; q += 1) {
    const a = (q % 3) / 3, b = floor(q / 3) / 3, p = [0, 1, 2].map((k) => (rows[j][i][k] * (1 - a) + rows[j][i + 1][k] * a) * (1 - b) + (rows[j + 1][i][k] * (1 - a) + rows[j + 1][i + 1][k] * a) * b);
    const [x, y] = cell(p), c = floor(y) * W + (floor(x) % W);
    top[c] = max(top[c], out(p));
  }
  for (const P of patches) {
    P.open = P.rows.map((row) => row.map((p) => {
      if (P.piece.apart) return 1;
      const [x, y] = cell(p), r = out(p), wide = 1 / max(0.25, cos(((y * 3 - 90) * PI) / 180));
      let shade = 0;
      for (let k = 0; k < 16; k += 1) {
        const far = k % 2 ? 2.6 : 1.3, X = floor(x + cos((k * PI) / 8) * far * wide + W) % W, Y = min(H - 1, max(0, floor(y + sin((k * PI) / 8) * far)));
        shade += clamp((top[Y * W + X] - r - 0.006) / 0.03) / 16;
      }
      return 1 - shade;
    }));
  }
}

// Value noise on a grid, for hair too short to run on: x cells along, y cells across.
const dot = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - floor(s); };
function grain(x, y) {
  const i = floor(x), j = floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  return (dot(i, j) * (1 - u) + dot(i + 1, j) * u) * (1 - v) + (dot(i, j + 1) * (1 - u) + dot(i + 1, j + 1) * u) * v;
}

/** colours: [dark, mid, light] sRGB. look: contrast, root, tips, streak of one person. */
export function paint(patches, colours, { detail = 1, look = {} } = {}) {
  const fine = detail > 0.6, along = fine ? 260 : 150, across = fine ? 980 : 560, LONG = 0.75, WIDE = 0.3, lines = 512 / (WIDE * across);
  const { w, h, painted } = pack(patches, { width: fine ? 1024 : 700, along, across });
  const n = w * h, rgba = new Uint8Array(n * 4), orm = new Uint8Array(n * 4), height = new Float32Array(n);
  const { contrast = 1, root = 0.3, tips = 1.06, streak = 0.4, short = null } = look;
  // One period of each noise is 1 head across, so strands keep their width on every lock.
  const mass = wave(7, 3), hair = wave(331, 13), pale = wave(109, 17), end = wave(89, 23), sway = wave(4, 29);
  for (const P of patches) if (painted.has(P)) {
    const { piece } = P, soft = contrast * (piece.soft ?? 1), [X, Y, W, H] = P.rect, R = P.rows.length - 1, C = P.us.length - (P.closed ? 0 : 1), shift = ((piece.seed || 3) * 0.317) % 1, dark = piece.dark ?? 1;
    const openAt = (t, u) => {
      const y = t * R, j = min(R - 1, floor(y)), b = y - j;
      let x = u * C;
      if (!P.closed) { let i = 0; while (i < C - 1 && P.us[i + 1] < u) i += 1; x = i + clamp((u - P.us[i]) / (P.us[i + 1] - P.us[i] || 1)); }
      const i = min(C - 1, floor(x)), a = x - i, i1 = P.closed ? (i + 1) % C : i + 1, o = P.open;
      return (o[j][i] * (1 - a) + o[j][i1] * a) * (1 - b) + (o[j + 1][i] * (1 - a) + o[j + 1][i1] * a) * b;
    };
    for (let q = 0; q < H; q += 1) for (let i = 0; i < W; i += 1) {
      const u = (q + 0.5) / H, t = (i + 0.5) / W, k = (Y + q) * w + X + i, x = t * P.long;
      // Closed forms repeat their noise a whole number of times round.
      const y0 = P.closed ? u * max(1, Math.round(P.wide * 1.2)) : u * P.wide * (piece.fine || 1.2) + shift, y = y0 + 0.0013 * sin(2 * PI * (x * 0.9 + 2 * sway(y0)));
      // Fine strands in soft clumps: the clumps swell and fade along the lock, the strands stay faint.
      const S = short ? 0.4 * grain(x * short[0], y * short[1]) + 0.35 * grain(x * short[0] * 1.9 + 9, y * short[1] * 1.7) + 0.25 * grain(x * short[0] * 0.35, y * short[1] * 0.16) : 0;
      const tuft = grain(x * 3.1 + 5, y * 9) * 0.6 + grain(x * 5.3, y * 24 + 7) * 0.4, go = 0.45 + 1.1 * grain(x * 4 + 3, y * 31);
      // Many thin strands, none as long as the lock, some crossing: real ones, from the sheet.
      let tone, high;
      const across1 = P.closed ? (u * max(1, Math.round(P.wide / WIDE))) : y / WIDE / (piece.fine || 1.2), grainOf = short ? [0, 0] : strandAt(x / LONG + shift * 7, across1 + shift * 3, lines);
      [tone, high] = grainOf;
      // A corkscrew: the strands run round the curl in a wound band, round on its middle, with a dark groove between two turns.
      const wound = piece.coil ? (((u + piece.coil * t) % 1) + 1) % 1 : 0, band = piece.coil ? sin(PI * wound) ** 0.7 : 1;
      if (piece.coil) [tone, high] = strandAt((t * 1.6 + u * 0.35 + shift) % 1, wound * 0.42 + shift * 3, 2);
      const N = short ? S : 0.5 + 0.3 * (tuft - 0.5) + 0.85 * (tone - 0.55);
      const bright = 0.5 * streak * max(0, pale(y + x * 0.003) - 0.75) * go;
      const T = clamp(0.5 + (N - 0.5) * 1.5 * soft + (mass(y) - 0.5) * 0.1 * soft + bright * soft);
      const start = clamp(x / (piece.rootLong || 0.16)), open = openAt(t, u);
      let light = dark * (1 - root * (1 - start) ** 1.6) * (0.42 + 0.58 * open ** 1.3) * (1 + (tips - 1) * t);
      if (piece.coil) light *= 0.38 + 0.72 * band;
      if (!P.closed) light *= 1 - (piece.rim ?? 0.2) * exp((-min(u, 1 - u) * P.wide) / 0.006);
      const c = ramp(colours, T), cut = piece.cuts ? piece.cuts[0] + (piece.cuts[1] - piece.cuts[0]) * clamp((Math.abs(u * 360 - 180) - 44) / 14) : piece.cut ?? 0.1, trim = 0.1 + 0.54 * end(y) + 0.36 * hair(y);
      const bare = (piece.rag && x < piece.rag * (0.15 + 0.85 * end(y * 1.9))) || (cut && t > 1 - cut * trim);
      for (let a = 0; a < 3; a += 1) rgba[k * 4 + a] = min(255, c[a] * light);
      rgba[k * 4 + 3] = bare ? 0 : 255;
      height[k] = short ? N : piece.coil ? 7 * band + 1.1 * high : 1.15 * high + 0.8 * tuft;
      orm[k * 4] = min(255, 255 * open * (0.7 + 0.5 * N)); orm[k * 4 + 1] = 255 * clamp(0.68 - 0.45 * N); orm[k * 4 + 3] = 255;
    }
  }
  return { map: { w, h, rgba }, normalMap: normalsFrom(height, w, h, fine ? 2 : 1.3), roughMap: { w, h, rgba: orm } };
}

/** Where (t, u) of a patch lies in the picture. */
export const uvOf = (P, pic) => (t, u) => { const [X, Y, W, H] = P.rect; return [(X + 0.5 + t * (W - 1)) / pic.w, (Y + 0.5 + u * (H - 1)) / pic.h]; };
