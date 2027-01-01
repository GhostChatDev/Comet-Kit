// The stage of site/painted.html: plays the pictures of a move on the ground, as large as they fit.
const UNIT = 860;                                                  // a grown person, in the figure's own units
const canvasOf = ({ rgba, w, h }) => { const c = Object.assign(document.createElement("canvas"), { width: w, height: h }); c.getContext("2d").putImageData(new ImageData(rgba, w, h), 0, 0); return c; };

export function stage(view) {
  const draw = view.getContext("2d"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const now = { play: null, time: 0, still: calm, box: null, last: null, tick: 0, aim: null, over: null, where: { x: 0, y: 0, s: 1 } };
  /** play = { board, pivot, ticks, stride, pixel, pictures: [frame or undefined] } */
  function set(play, again) { if (!again) now.time = 0; now.play = play; }
  const index = ({ ticks }) => { let t = now.time % ticks.reduce((a, b) => a + b, 0), i = 0; while (t >= ticks[i]) t -= ticks[i++]; return i; };

  function frame(stamp) {
    requestAnimationFrame(frame);
    const passed = Math.min(6, (stamp - (now.tick || stamp)) * .06); now.tick = stamp; const p = now.play; if (!p) return;
    const ratio = Math.min(3, devicePixelRatio || 1), W = Math.round(view.clientWidth * ratio), H = Math.round(view.clientHeight * ratio); if (!W || !H) return;
    if (view.width !== W || view.height !== H) { view.width = W; view.height = H; }
    const whole = p.ticks.every((_, i) => p.pictures[i]), i = index(p), got = p.pictures[i] || p.pictures.find(Boolean);
    if (!now.still && whole) now.time += passed;
    if (got) { got.canvas ||= canvasOf(got); now.last = { got, p }; }
    if (!now.last) return;
    // how much room the whole move needs, round the feet, in the figure's own units
    const { p: q } = now.last, k = q.high / UNIT, near = now.aim, all = q.pictures.filter(Boolean), wish = [Math.min(...all.map((a) => a.x - q.pivot[0])) / k, Math.min(...all.map((a) => a.y - q.pivot[1])) / k, Math.max(...all.map((a) => a.x + a.w - q.pivot[0])) / k];
    now.box = now.box && !calm ? now.box.map((v, j) => v + (wish[j] - v) * Math.min(1, passed * .12)) : wish;
    const [left, top, right] = near || now.box, low = near ? near[3] : 90; let s = Math.min(W * .94 / (right - left), H * .92 / (low - top));
    if (q.pixel) s = Math.max(1, Math.floor(Math.min(W * .98 / (wish[2] - wish[0]), H * .98 / (60 - wish[1])) / k)) * k;      // whole dots only
    const x = Math.round(W / 2 - (left + right) / 2 * s), y = near ? Math.round(H / 2 - (top + low) / 2 * s) : Math.round(H - Math.max(40, low * .8) * s * (q.pixel ? .7 : 1)), one = s / k;
    draw.fillStyle = "#c9cfc6"; draw.fillRect(0, 0, W, H); draw.fillStyle = "#a9a98c"; draw.fillRect(0, y - 8 * s, W, H);
    // the ground goes by when they walk, so the feet can be seen to stand
    const round = q.ticks.reduce((a, b) => a + b, 0), gone = q.stride * (Math.floor(now.time / round) + index(q) / q.ticks.length), gap = 170; draw.fillStyle = "#8b8a6c";
    for (let m = -(gone % gap) - gap * Math.ceil(x / s / gap); m * s + x < W; m += gap) draw.fillRect(Math.round(x + m * s), Math.round(y + 26 * s), Math.ceil(46 * s), Math.ceil(7 * s));
    const g = now.last.got; draw.imageSmoothingEnabled = !q.pixel; draw.imageSmoothingQuality = "high";
    draw.drawImage(g.canvas, x + (g.x - q.pivot[0]) * one, y + (g.y - q.pivot[1]) * one, g.w * one, g.h * one);
    now.where = { x, y, s }; now.over?.(draw, now.where);
  }
  requestAnimationFrame(frame);
  return {
    /** Come closer: [left, top, right, low] round the feet in the figure's own units; null = all of them. */
    aim: (box) => { now.aim = box; },
    /** over(canvas context, { x, y, s }) draws on top of the picture. */
    over: (draws) => { now.over = draws; },
    /** A place of the screen, round the feet in the figure's own units. */
    place: (cx, cy) => { const r = view.getBoundingClientRect(), { x, y, s } = now.where; return [((cx - r.left) * view.width / r.width - x) / s, ((cy - r.top) * view.height / r.height - y) / s]; },
    set, hold: (still) => { now.still = still; }, still: () => now.still, index: () => (now.play ? index(now.play) : 0),
  };
}
