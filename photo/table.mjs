// Finds a thing that stands on a table in front of a wall, as in a phone photo: two backgrounds with a line between
// them, wood grain, a shadow. No trained model: the picture's own left and right edges say how each row looks where the
// thing is not, and then every dot is weighed: is its colour more like the background's at this height, or the thing's?
const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1];

/** The background from row to row: at(x, y, k) = the colour (k 0, 1) and light (k 2) there, spread[y] = how uneven its light is. */
export function rowsOf(f, w, h) {
  const deep = Math.max(4, Math.round(w * 0.07)), side = [0, 1].map(() => Array.from({ length: 3 }, () => new Float32Array(h))), spread = new Float32Array(h);
  for (let y = 0; y < h; y += 1) for (const s of [0, 1]) for (let k = 0; k < 3; k += 1) {
    const list = [];
    for (let v = Math.max(0, y - 1); v <= Math.min(h - 1, y + 1); v += 1) for (let x = 0; x < deep; x += 1) list.push(f[(v * w + (s ? w - 1 - x : x)) * 3 + k]);
    side[s][k][y] = middle(list);
    if (k === 2) spread[y] = Math.max(spread[y], list[Math.floor(list.length * 0.9)] - list[Math.floor(list.length * 0.1)]);
  }
  return { spread, at: (x, y, k) => side[0][k][y] + ((side[1][k][y] - side[0][k][y]) * x) / (w - 1) };
}

/** Share of the dots at the left and right edge that do not have the colour of their own row: wood has little, a mess has much. */
function busy(f, w, h, back) {
  let odd = 0, all = 0;
  for (let y = 0; y < h; y += 1) for (let s = 0; s < 8; s += 1) { const x = s < 4 ? s : w - 1 - (s - 4), i = (y * w + x) * 3; all += 1; if (Math.hypot(f[i] - back.at(x, y, 0), f[i + 1] - back.at(x, y, 1)) > 0.06) odd += 1; }
  return odd / all;
}

const BIN = [0.014, 0.014, 0.22], WIDE = [72, 72, 28], LOW = [0, 0, -5.4];
const binOf = (f, i) => { const [a, b, c] = [0, 1, 2].map((k) => Math.max(1, Math.min(WIDE[k] - 2, Math.floor((f[i * 3 + k] - LOW[k]) / BIN[k])))); return (c * WIDE[1] + b) * WIDE[0] + a; };
/** How often each colour comes, a little smeared, so that a colour close to a known one counts too. */
function colours(bins, list) {
  const out = new Float32Array(WIDE[0] * WIDE[1] * WIDE[2]);
  for (const i of list) out[bins[i]] += 1;
  for (const step of [1, WIDE[0], WIDE[0] * WIDE[1]]) for (let round = 0; round < 2; round += 1) {
    let before = 0;
    for (let i = 0; i + step < out.length; i += 1) { if (step === 1) { const own = out[i]; out[i] = own * 0.5 + (before + out[i + 1]) * 0.25; before = own; } }
    if (step > 1) { const old = Float32Array.from(out); for (let i = step; i + step < out.length; i += 1) out[i] = old[i] * 0.5 + (old[i - step] + old[i + step]) * 0.25; }
  }
  const all = list.length + 1;
  return (bin) => (out[bin] + 2e-3) / all;
}

/**
 * `f` = features of the picture (find.mjs). Gives { out, back, like, shows }: `out` = 1 for each dot of the background that hangs
 * together with the edge of the picture, `shows` tells a hole in the thing from pale paint. Throws when there is too much to see.
 */
export function offTheTable(f, w, h) {
  const back = rowsOf(f, w, h), n = w * h, reach = Math.max(2, Math.round(h * 0.03));
  if (busy(f, w, h, back) > 0.3) throw new Error("the background is too busy; use a picture of one thing in front of a plain wall, or a PNG that is already cut out");
  // The table's line is bent a little by the lens and stands at another height in the middle: rows near by count too.
  const off = new Float32Array(n), dark = new Float32Array(n);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * w + x;
    let best = Infinity;
    for (let v = Math.max(0, y - reach); v <= Math.min(h - 1, y + reach); v += 1) {
      const tint = Math.hypot(f[i * 3] - back.at(x, v, 0), f[i * 3 + 1] - back.at(x, v, 1)), light = f[i * 3 + 2] - back.at(x, v, 2), loose = 0.12 + back.spread[v];
      // Brighter than the background is strange; darker may be shadow, and shadow deepens a colour a little.
      const cost = tint / (0.02 + 0.03 * Math.min(1, Math.max(0, -light))) + Math.max(0, light - loose) * 4 + Math.max(0, -light - loose) * 0.5;
      if (cost < best) { best = cost; dark[i] = light; }
    }
    off[i] = best;
  }
  const bins = Int32Array.from({ length: n }, (_, i) => binOf(f, i)), rim = (i) => { const x = i % w, y = (i - x) / w; return x < 3 || y < 3 || x > w - 4 || y > h - 4; };
  let own = Uint8Array.from(off, (v, i) => (v > 2.2 && !rim(i) ? 1 : 0));
  const band = Math.max(6, Math.round(h * 0.16));
  for (let round = 0; round < 6; round += 1) {
    const thing = colours(bins, all(n, (i) => own[i] && off[i] > 1.6)), zones = [];
    for (let y0 = 0; y0 < h; y0 += band) zones.push(colours(bins, all(n, (i) => { const y = Math.floor(i / w); return !own[i] && y >= y0 - band && y < y0 + 2 * band; })));
    const say = Float32Array.from({ length: n }, (_, i) => Math.max(-4, Math.min(4, Math.log(thing(bins[i]) / zones[Math.floor(i / w / band)](bins[i])))) + Math.max(-2, Math.min(3, (off[i] - 1.7) * 1.3)));
    // Dots side by side mostly belong together.
    for (let k = 0; k < 6; k += 1) {
      const next = new Uint8Array(n);
      for (let i = 0; i < n; i += 1) {
        if (rim(i)) continue;
        const near = own[i - 1] + own[i + 1] + own[i - w] + own[i + w] + 0.7 * (own[i - w - 1] + own[i - w + 1] + own[i + w - 1] + own[i + w + 1]);
        next[i] = say[i] + 1.1 * (near - 3.4) > 0 ? 1 : 0;
      }
      own = next;
    }
  }
  own = withoutHairs(own, w, h);
  const out = new Uint8Array(n), list = all(n, (i) => { const x = i % w, y = (i - x) / w; return !own[i] && (x === 0 || y === 0 || x === w - 1 || y === h - 1); });
  for (const i of list) out[i] = 1;
  for (let q = 0; q < list.length; q += 1) { const i = list[q], x = i % w, y = (i - x) / w; for (const [a, b] of NEXT) { const j = i + a + b * w; if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h && !out[j] && !own[j]) { out[j] = 1; list.push(j); } } }
  // Do these dots, closed in by the thing, show what is behind it? A table there has its grain, the thing's shadow and a line
  // that may slant, so each dot may fit any row near by. White paint fits at its middle, but not in its shaded quarter.
  const shows = (dots) => {
    const far = Math.round(h * 0.12), miss = dots.map((i) => {
      const x = i % w, y = (i - x) / w;
      let best = Infinity;
      for (let v = Math.max(0, y - far); v <= Math.min(h - 1, y + far); v += 1) best = Math.min(best, Math.hypot(f[i * 3] - back.at(x, v, 0), f[i * 3 + 1] - back.at(x, v, 1)) + Math.max(0, f[i * 3 + 2] - back.at(x, v, 2) - 0.25));
      return best;
    }).sort((a, b) => a - b);
    return miss[Math.floor(miss.length * 0.75)] < 0.025 && miss[Math.floor(miss.length * 0.9)] < 0.045;
  };
  return { out, back, like: (i) => !own[i], shows };
}
const all = (n, is) => { const list = []; for (let i = 0; i < n; i += 1) if (is(i)) list.push(i); return list; };

// Takes away lines one or two dots thin, such as the far edge of the table, but keeps the thing's own fine ends.
function withoutHairs(own, w, h) {
  const n = w * h, core = new Uint8Array(n), keep = new Uint8Array(n);
  const ring = [0, 1, -1, w, -w, w + 1, w - 1, 1 - w, -w - 1];
  for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) { const i = y * w + x; core[i] = ring.every((d) => own[i + d]) ? 1 : 0; }
  for (let i = 0; i < n; i += 1) if (core[i]) keep[i] = 1;
  for (let round = 0; round < 3; round += 1) { const old = Uint8Array.from(keep); for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) { const i = y * w + x; if (!old[i] && own[i] && ring.some((d) => old[i + d])) keep[i] = 1; } }
  return keep;
}
