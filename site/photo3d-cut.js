// Photo to 3D, cutting out: what is background, what is a shadow on the floor, what is a gap, and
// whether the figure is still in one piece. Pictures are { width, height, data } with RGBA bytes.
const { min, max, abs, round } = Math;

/** Pieces of the filled cells of a grid that hang together: a number per cell (0 is empty), and the sizes. */
export function pieces(mask, W, H, D = 1) {
  const part = new Int32Array(mask.length), sizes = [0], list = new Int32Array(mask.length);
  for (let s = 0; s < mask.length; s += 1) {
    if (!mask[s] || part[s]) continue;
    const n = sizes.length;
    let top = 0, size = 0;
    const add = (i) => { if (mask[i] && !part[i]) { part[i] = n; list[top] = i; top += 1; } };
    add(s);
    while (top) {
      const i = list[top -= 1], x = i % W, y = ((i / W) | 0) % H, z = (i / (W * H)) | 0;
      size += 1;
      if (x > 0) add(i - 1); if (x < W - 1) add(i + 1);
      if (y > 0) add(i - W); if (y < H - 1) add(i + W);
      if (z > 0) add(i - W * H); if (z < D - 1) add(i + W * H);
    }
    sizes.push(size);
  }
  return { part, sizes };
}

/** What can be told of every dot: how far from the background colour, how steep, and if it is that colour in shade. */
function read({ width: w, height: h, data }, key, strong) {
  const far = new Uint16Array(w * h), steep = new Uint16Array(w * h), shade = new Uint8Array(w * h), soft = new Float32Array(w * h * 3);
  const long = key[0] ** 2 + key[1] ** 2 + key[2] ** 2 || 1;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * w + x, p = i * 4, r = data[p], g = data[p + 1], b = data[p + 2];
    far[i] = abs(r - key[0]) + abs(g - key[1]) + abs(b - key[2]);
    const much = (r * key[0] + g * key[1] + b * key[2]) / long, off = max(abs(r - much * key[0]), abs(g - much * key[1]), abs(b - much * key[2]));
    shade[i] = much > (strong ? 0.22 : 0.35) && much < 1.05 && off < (strong ? 30 : 9) ? 1 : 0;
    // A calmer picture, so the grain of a JPEG does not read as an edge.
    const x0 = max(0, x - 1), x1 = min(w - 1, x + 1), y0 = max(0, y - 1), y1 = min(h - 1, y + 1);
    for (let k = 0; k < 3; k += 1) {
      let sum = 0;
      for (let v = y0; v <= y1; v += 1) for (let u = x0; u <= x1; u += 1) sum += data[(v * w + u) * 4 + k];
      soft[i * 3 + k] = sum / ((x1 - x0 + 1) * (y1 - y0 + 1));
    }
  }
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * w + x, l = (i - (x > 0)) * 3, r = (i + (x < w - 1)) * 3, u = (i - (y > 0 ? w : 0)) * 3, d = (i + (y < h - 1 ? w : 0)) * 3;
    let a = 0, b = 0;
    for (let k = 0; k < 3; k += 1) { a += abs(soft[l + k] - soft[r + k]); b += abs(soft[u + k] - soft[d + k]); }
    steep[i] = max(a, b);
  }
  return { far, steep, shade };
}

/** Everything the edge of the picture can reach over `open` ground with a ball of this size: it cannot slip through a small leak. */
function reach(open, w, h, ball) {
  const room = new Uint8Array(w * h), back = new Uint8Array(w * h), list = [];
  for (let i = 0; i < w * h; i += 1) room[i] = open[i] ? 255 : 0;
  const near = (i, j) => { if (room[j] < room[i]) room[i] = min(room[i], room[j] + 1); };
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const i = y * w + x; if (x) near(i, i - 1); if (y) near(i, i - w); if (x && y) near(i, i - w - 1); if (y && x < w - 1) near(i, i - w + 1); }
  for (let y = h - 1; y >= 0; y -= 1) for (let x = w - 1; x >= 0; x -= 1) { const i = y * w + x; if (x < w - 1) near(i, i + 1); if (y < h - 1) near(i, i + w); if (x < w - 1 && y < h - 1) near(i, i + w + 1); if (x && y < h - 1) near(i, i + w - 1); }
  const go = (i, least) => { if (!back[i] && room[i] > least) { back[i] = 1; list.push(i); } };
  const spread = (from, least, next) => { for (const i of from) { const x = i % w; if (x > 0) next(i - 1, least); if (x < w - 1) next(i + 1, least); if (i >= w) next(i - w, least); if (i < w * (h - 1)) next(i + w, least); } };
  for (let x = 0; x < w; x += 1) { go(x, ball); go((h - 1) * w + x, ball); }
  for (let y = 0; y < h; y += 1) { go(y * w, ball); go(y * w + w - 1, ball); }
  while (list.length) spread([list.pop()], ball, go);
  // The ball itself fills the last steps up to the edge it touched.
  for (let n = 0; n < ball; n += 1) {
    const rim = [];
    for (let i = 0; i < w * h; i += 1) if (back[i]) { const x = i % w; if ((x > 0 && !back[i - 1]) || (x < w - 1 && !back[i + 1]) || (i >= w && !back[i - w]) || (i < w * (h - 1) && !back[i + w])) rim.push(i); }
    spread(rim, 0, go);
    list.length = 0;
  }
  return back;
}

/** Takes off the thin rim of background that the ball could not touch: so many dots deep, no more. Beside dark parts its grain goes too. */
function peel(back, far, tight, w, h, deep) {
  let dark = Uint8Array.from(far, (f) => (f > 110 ? 1 : 0));
  for (let n = 0; n < deep; n += 1) { const next = dark.slice(); for (let i = w; i < w * (h - 1); i += 1) if (dark[i - 1] || dark[i + 1] || dark[i - w] || dark[i + w]) next[i] = 1; dark = next; }
  for (let n = 0; n < deep; n += 1) {
    const off = [];
    for (let i = 0; i < w * h; i += 1) if (!back[i] && (far[i] <= tight || (dark[i] && far[i] <= 40))) { const x = i % w; if ((x > 0 && back[i - 1]) || (x < w - 1 && back[i + 1]) || (i >= w && back[i - w]) || (i < w * (h - 1) && back[i + w])) off.push(i); }
    for (const i of off) back[i] = 1;
  }
}

/** What is left of a shadow (its hard rim, a wedge by a shoe): shade by the feet that lies flat, with open air above it. */
function sweepFloor(back, open, { shade }, w, h, floor) {
  const flat = new Uint8Array(w * h);
  for (let x = 0; x < w; x += 1) {
    let air = back[max(0, floor - 1) * w + x];
    for (let y = floor; y < h; y += 1) { const i = y * w + x; if (back[i]) air = 1; else if (!shade[i]) air = 0; else if (air) flat[i] = 1; }
    // And a thin layer of it under a sole.
    for (let y = h - 1; y >= floor; y -= 1) {
      if (back[y * w + x]) continue;
      let top = y;
      while (top >= floor && shade[top * w + x] && !back[top * w + x]) top -= 1;
      if (y - top <= h * 0.018) for (let v = top + 1; v <= y; v += 1) open[v * w + x] = back[v * w + x] = 1;
      break;
    }
  }
  for (let y = floor; y < h; y += 1) for (let x = 0, from = 0, all = 1; x <= w; x += 1) { // and thin posts of it
    const i = y * w + x;
    if (x < w && !back[i]) { all &= shade[i]; continue; }
    if (all && x - from <= w * 0.01) for (let u = from; u < x; u += 1) open[y * w + u] = back[y * w + u] = 1;
    from = x + 1; all = 1;
  }
  const { part, sizes } = pieces(flat, w, h), spot = sizes.map(() => [w, 0, h, 0]);
  for (let i = 0; i < w * h; i += 1) if (part[i]) { const s = spot[part[i]], x = i % w, y = (i / w) | 0; s[0] = min(s[0], x); s[1] = max(s[1], x + 1); s[2] = min(s[2], y); s[3] = max(s[3], y + 1); }
  // A toe of a grey shoe is rounder than a shadow.
  for (let i = 0; i < w * h; i += 1) { const [x0, x1, y0, y1] = spot[part[i]]; if (part[i] && (y1 - y0 < (x1 - x0) * 0.4 || sizes[part[i]] < (y1 - y0) * h * 0.006)) open[i] = back[i] = 1; }
}

/** Background shut in by the figure: between legs, or between an arm and the body. Painted bellies and eyes stay. */
function openGaps(back, { far, steep }, { w, h, tight, edge, strong, plain, boxes }) {
  const like = Uint8Array.from(back, (b, i) => (!b && far[i] <= tight ? 1 : 0)), { part, sizes } = pieces(like, w, h);
  const spot = sizes.map(() => ({ x0: w, x1: 0, y0: h, y1: 0, rim: 0, sharp: 0, same: 0, close: 0 }));
  for (let i = 0; i < w * h; i += 1) {
    const n = part[i];
    if (!n) continue;
    const x = i % w, y = (i / w) | 0, s = spot[n];
    s.x0 = min(s.x0, x); s.x1 = max(s.x1, x + 1); s.y0 = min(s.y0, y); s.y1 = max(s.y1, y + 1); s.same += far[i] <= plain + 2 ? 1 : 0;
    if (x > 0 && x < w - 1 && y > 0 && y < h - 1 && (!like[i - 1] || !like[i + 1] || !like[i - w] || !like[i + w])) { s.rim += 1; s.sharp += max(steep[i], steep[i - 1], steep[i + 1], steep[i - w], steep[i + w]) > edge ? 1 : 0; }
  }
  // How many of its dots lie right behind the outline: a gap between fingers does, a button does not.
  let skin = back;
  for (let n = 0; n < max(2, round(h * 0.008)); n += 1) { const next = skin.slice(); for (let i = w; i < w * (h - 1); i += 1) if (!skin[i] && (skin[i - 1] || skin[i + 1] || skin[i - w] || skin[i + w])) next[i] = 1; skin = next; }
  for (let i = 0; i < w * h; i += 1) if (part[i] && skin[i]) spot[part[i]].close += 1;
  const gap = sizes.map((size, n) => {
    const s = spot[n], box = n && boxes.find((b) => s.x0 >= b.x0 && s.x1 <= b.x1);
    if (!box) return false;
    if (!strong && s.y0 > box.y0 + (box.y1 - box.y0) * 0.35 && s.close && size > 5 && size < box.area * 0.01 && s.sharp > s.rim * 0.45) return true; // between fingers
    if (s.sharp < s.rim * 0.55) return false; // a bright fold of a white shirt ends softly, a gap ends sharply
    const share = size / box.area, tall = box.y1 - box.y0, wide = box.x1 - box.x0;
    if (strong) return size > 5;
    if (s.same < size * 0.5) return false;
    if (s.y1 > box.y0 + tall * 0.72) return share > 0.002; // it ends low: between the legs
    const middle = (box.x0 + box.x1) / 2, beside = s.x0 > middle + wide * 0.04 || s.x1 < middle - wide * 0.04;
    return beside && share > 0.01 && s.y1 - s.y0 > s.x1 - s.x0 && s.y0 > box.y0 + tall * 0.2;
  });
  for (let i = 0; i < w * h; i += 1) if (gap[part[i]]) back[i] = 1;
}

/** Narrow leftovers of the background that the ball could not enter: the wedge behind a beard, the slit behind a strap. The walls
 *  round them are of quite another colour; a white shirt has soft folds beside it, and stays. */
function wedges(back, far, { w, h, boxes }) {
  const like = Uint8Array.from(back, (b, i) => (!b && far[i] <= 60 ? 1 : 0)), { part, sizes } = pieces(like, w, h), spot = sizes.map(() => ({ x: 0, y: h, sum: 0, touch: 0, walls: 0, hard: 0, near: 0 })), thin = max(3, round(h * 0.01));
  const wall = (i, step) => { for (let n = 1; n < 6; n += 1) { const j = i + step * n; if (j < 0 || j >= w * h || back[j]) return false; if (far[j] > 200) return true; } return false; };
  for (let i = 0; i < w * h; i += 1) {
    if (!part[i]) continue;
    const s = spot[part[i]], x = i % w, y = (i / w) | 0; s.x = x; s.y = min(s.y, y); s.sum += far[i];
    for (const step of [1, -1, w, -w]) { const j = i + step; if (j < 0 || j >= w * h || like[j]) continue; if (back[j]) s.touch += 1; else { s.walls += 1; s.hard += wall(i, step) ? 1 : 0; } }
    for (let n = 1; n <= thin; n += 1) if ((x + n < w && back[i + n]) || (x >= n && back[i - n])) { s.near += 1; break; }
  }
  const go = sizes.map((size, n) => {
    const s = spot[n], box = n && boxes.find((b) => s.x >= b.x0 && s.x < b.x1); if (!box || size < 6 || size > box.area * 0.006 || s.sum > size * 22 || s.hard < s.walls * 0.85) return false;
    return s.touch > 2 || (s.near > size * 0.3 && s.y > box.y0 + (box.y1 - box.y0) * 0.22);
  });
  for (let i = 0; i < w * h; i += 1) if (go[part[i]]) back[i] = 1;
}

/** The figures on the picture, left to right: boxes of columns that hold something. */
function findBoxes(back, w, h) {
  const boxes = [];
  let box = null;
  for (let x = 0; x <= w; x += 1) {
    let n = 0, y0 = h, y1 = 0;
    if (x < w) for (let y = 0; y < h; y += 1) if (!back[y * w + x]) { n += 1; y0 = min(y0, y); y1 = y + 1; }
    if (n > 1) { box ??= { x0: x, x1: x, y0: h, y1: 0, area: 0 }; box.x1 = x + 1; box.y0 = min(box.y0, y0); box.y1 = max(box.y1, y1); box.area += n; } else if (box) { boxes.push(box); box = null; }
  }
  return boxes;
}

/** Crumbs go; a piece of the figure that hangs on nothing, or clothes that were eaten, is a torn figure. */
function checkWhole(back, { far, steep, shade }, { w, h, tight, strong, flat }) {
  const mask = Uint8Array.from(back, (b) => 1 - b), { part, sizes } = pieces(mask, w, h), biggest = max(...sizes), spot = sizes.map(() => ({ x0: w, x1: 0, y0: h, y1: 0, shade: 0 }));
  for (let i = 0; i < w * h; i += 1) { const s = spot[part[i]], y = (i / w) | 0, x = i % w; if (part[i]) { s.x0 = min(s.x0, x); s.x1 = max(s.x1, x + 1); s.y0 = min(s.y0, y); s.y1 = max(s.y1, y + 1); s.shade += shade[i]; } }
  const figures = sizes.map((s, n) => s > biggest * 0.5 && spot[n].y1 - spot[n].y0 > 7), low = max(...spot.filter((_, n) => figures[n]).map((s) => s.y1)), tall = low - min(h, ...spot.filter((_, n) => figures[n]).map((s) => s.y0));
  let torn = false; // What is left out is counted by the figure it is nearest to: the same sword in three views is one.
  const near = spot.flatMap((s, n) => (figures[n] ? [{ at: (s.x0 + s.x1) / 2, sticks: 0, n: 0, size: 0, x0: w, x1: 0, y0: h, y1: 0 }] : [])), by = (s) => near.reduce((a, b) => (abs(b.at - (s.x0 + s.x1) / 2) < abs(a.at - (s.x0 + s.x1) / 2) ? b : a));
  const drop = sizes.map((size, n) => {
    if (!n || figures[n]) return false;
    const { y0, y1, shade: dark } = spot[n], crumb = y1 - y0 < tall * 0.03 && y0 > low - tall * 0.45; // the far rim of a long shadow
    // A loose thin stick (half a sword) is no torn figure: it is left out, and the page says so.
    const long = Math.hypot(spot[n].x1 - spot[n].x0, y1 - y0), wide = size / long;
    if (size > biggest * 0.002 && wide < tall * 0.02 && long > wide * 6 && long > tall * 0.05 && !(dark > size * 0.8 && y0 > low - tall * 0.45)) { by(spot[n]).sticks += 1; return true; }
    if (size > biggest * 0.004 && !(dark > size * 0.8 && (crumb || y0 > low - tall * 0.25))) torn = true;
    if (y1 < low - tall * 0.1 && dark < size * 0.5) { const s = spot[n], dust = by(s); dust.n += 1; dust.size += size; dust.x0 = min(dust.x0, s.x0); dust.x1 = max(dust.x1, s.x1); dust.y0 = min(dust.y0, y0); dust.y1 = max(dust.y1, y1); }
    return true;
  });
  for (const d of near) { const line = Math.hypot(d.x1 - d.x0, d.y1 - d.y0); if (d.n > 3 && line > tall * 0.08 && d.size > line * 0.6 && d.size < line * tall * 0.02) d.sticks += 1; } // crumbs in one line: a stick one dot thick
  const sticks = max(0, ...near.map((d) => d.sticks));
  for (let i = 0; i < w * h; i += 1) if (drop[part[i]]) back[i] = 1;
  // On a flat background a real gap has its very colour; pale dots in rows between parts of the figure were clothes.
  let eaten = 0;
  if (flat && !strong) for (let y = 0; y < low - tall * 0.25; y += 1) {
    let run = 0, seen = false;
    for (let x = 0; x < w; x += 1) { const i = y * w + x; if (!back[i]) { if (seen) eaten += run; run = 0; seen = true; } else if (far[i] > tight && steep[i] < 30) run += 1; }
  }
  return { whole: !torn && eaten < biggest * 0.03, sticks };
}

const WAY_OUT = {
  pale: "Parts of the figure came loose: its colours are too close to the background. Ask the image app for a plain bright green background, then try again.",
  strong: "Parts of the figure came loose: its colours are too close to the background. Ask the image app for another plain background colour that the figure does not have, then try again.",
};

/** Foreground mask and boxes of the views, left to right. Throws a sentence a person can act on. */
export function cutViews(picture) {
  const { width: w, height: h, data } = picture, corners = [0, w - 1, (h - 1) * w, h * w - 1].map((i) => data.subarray(i * 4, i * 4 + 4));
  const clear = corners.filter((c) => c[3] < 128).length >= 2, key = [0, 1, 2].map((k) => corners.map((c) => c[k]).sort((a, b) => a - b)[1]);
  const strong = max(...key) - min(...key) > 70; // a colour like green: clothes and skin do not have it, so it may be cut boldly
  let back, seen = null, how = null;
  if (clear) back = Uint8Array.from({ length: w * h }, (_, i) => (data[i * 4 + 3] < 128 ? 1 : 0));
  else {
    seen = read(picture, key, strong);
    const { far, steep, shade } = seen, edges = [], ball = strong ? 0 : max(1, round(max(w, h) * 0.0022));
    for (let x = 0; x < w; x += 1) edges.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y += 1) edges.push(y * w, y * w + w - 1);
    const most = (list) => edges.map((i) => list[i]).sort((a, b) => a - b)[(edges.length * 0.85) | 0], grain = most(steep), tight = strong ? 60 : min(45, 8 + 2 * grain), edge = min(45, 7 + 2 * grain);
    how = { w, h, tight, edge, strong, plain: most(far), flat: most(far) <= 6 };
    const open = Uint8Array.from(far, (f, i) => (data[i * 4 + 3] < 128 || (strong ? f <= 60 || shade[i] : f <= 60 && steep[i] <= edge) ? 1 : 0));
    back = reach(open, w, h, ball);
    how.boxes = findBoxes(back, w, h);
    if (!strong && how.boxes.length) {
      // A shadow lies on the floor: the background colour in shade, soft, by the feet.
      const y0 = min(...how.boxes.map((b) => b.y0)), y1 = max(...how.boxes.map((b) => b.y1)), floor = round(y1 - (y1 - y0) * 0.25);
      for (let i = floor * w; i < w * h; i += 1) if (shade[i] && steep[i] <= 48) open[i] = 1;
      back = reach(open, w, h, ball);
      for (let n = 0; n < 3; n += 1) {
        sweepFloor(back, open, seen, w, h, floor);
        peel(back, far, tight, w, h, ball + 2);
        how.boxes = findBoxes(back, w, h);
        openGaps(back, seen, how);
      }
      wedges(back, far, how);
    } else openGaps(back, seen, how);
  }
  let rim = 0;
  for (let x = 0; x < w; x += 1) rim += back[x] + back[(h - 1) * w + x];
  for (let y = 0; y < h; y += 1) rim += back[y * w] + back[y * w + w - 1];
  if (rim < (w + h) * 1.4) throw new Error("The background is not plain. Use a picture with one flat colour behind the subject.");
  if (!back.includes(0)) throw new Error("Nothing was found on the background. Try another picture.");
  const { whole, sticks } = clear ? { whole: true, sticks: 0 } : checkWhole(back, seen, how);
  if (!whole) throw new Error(WAY_OUT[strong ? "strong" : "pale"]);
  const boxes = findBoxes(back, w, h), biggest = max(0, ...boxes.map((b) => b.area)), views = boxes.filter((b) => b.area > biggest * 0.15 && b.y1 - b.y0 > 7);
  if (!views.length) throw new Error("Nothing was found on the background. Try another picture.");
  if (views.length === 2) throw new Error("Two figures were found. Use one, or three: front, left side and back.");
  // 1 view, or front/side/back; a four-view Comet Kit sheet is top, side, front, back.
  const named = views.length === 4 ? { side: views[1], front: views[2], back: views[3] } : views.length >= 3 ? { front: views[0], side: views[1], back: views[2] } : { front: views[0] };
  return { ...named, sticks, count: Object.keys(named).length, back_mask: back, key: clear ? null : key, width: w, height: h, data };
}
