// Sheets on the create page: the thing or person turns through its directions and plays its moves; drag or the arrow keys turn it by hand.
const GROUND = "#dfe3da", canvasOf = ({ data, width, height }) => { const c = Object.assign(document.createElement("canvas"), { width, height }); c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0); return c; };
let turning = 0, drop = null;
export function stopSheet() { cancelAnimationFrame(turning); drop?.abort(); }

/** The box round everything that is drawn, as seen from the foot: [left, top, right, bottom]. */
function boxOf({ data, width, height, foot: [fx, fy] = [0, 0] }, box = [1e9, 1e9, -1e9, -1e9]) {
  for (let y = 0, i = 3; y < height; y += 1) for (let x = 0; x < width; x += 1, i += 4) if (data[i]) { box[0] = Math.min(box[0], x - fx); box[1] = Math.min(box[1], y - fy); box[2] = Math.max(box[2], x - fx + 1); box[3] = Math.max(box[3], y - fy + 1); }
  return box;
}
/** Which picture of a move is on at a moment (seconds); some pictures stand longer than others. */
function frameAt(show, clip, seconds) {
  const frames = show.frames(clip), ticks = show.ticks?.(clip); if (!ticks) return Math.floor(seconds * show.fps) % frames;
  let left = (seconds * 60) % ticks.reduce((a, b) => a + b, 0), i = 0; while (i < frames - 1 && left >= ticks[i]) left -= ticks[i++]; return i;
}

/** Plays one move; gives back what changes the move. */
export function playSheet(canvas, show) {
  stopSheet(); drop = new AbortController();
  const { ways, front = 0 } = show, { signal } = drop, calm = matchMedia("(prefers-reduced-motion: reduce)").matches, kept = new Map(), stay = ways > 8 ? 0.14 : show.person ? 1.8 : 0.9;
  let clip = show.first, way = front, box = null, begin = performance.now(), turned = begin, byHand = calm, drag = null, last = "";
  const cell = (w, f) => { const key = `${clip} ${w} ${f}`; if (!kept.has(key)) { const p = show.picture(w, clip, f); kept.set(key, { c: canvasOf(p), foot: p.foot ?? [0, 0] }); } return kept.get(key); };
  function start(name) {
    clip = name; begin = performance.now(); last = ""; kept.clear(); box = [0, 0, ...show.cell];
    // All stand small in a wide cell: only what this move needs is shown, so that it is big on a phone too.
    if (ways <= 8) { box = undefined; for (let w = 0; w < ways; w += 1) for (let f = 0; f < show.frames(clip); f += 1) box = boxOf(show.picture(w, clip, f), box); box = [box[0] - 4, box[1] - 4, box[2] + 4, box[3] + 4]; }
    Object.assign(canvas, { width: box[2] - box[0], height: box[3] - box[1] });
  }
  const turn = (by) => { byHand = true; way = (way + by + ways) % ways; };
  canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); drag = e.clientX; }, { signal });
  canvas.addEventListener("pointermove", (e) => { const step = ways > 8 ? 14 : 44; if (drag !== null && Math.abs(e.clientX - drag) >= step) { turn(e.clientX > drag ? -1 : 1); drag = e.clientX; } }, { signal });
  for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, () => { drag = null; }, { signal });
  canvas.addEventListener("keydown", (e) => { const by = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (by) { e.preventDefault(); turn(by); } }, { signal });
  function step(now) {
    turning = requestAnimationFrame(step);
    if (!byHand && now - turned > stay * 1000) { way = (way + 1) % ways; turned = now; }
    const f = calm ? 0 : frameAt(show, clip, Math.max(0, now - begin) / 1000), key = `${way} ${f}`; if (key === last) return; last = key;
    const { c, foot } = cell(way, f), draw = canvas.getContext("2d"); draw.clearRect(0, 0, canvas.width, canvas.height); draw.drawImage(c, -foot[0] - box[0], -foot[1] - box[1]);
  }
  start(clip); step(begin); return start;
}

/** Pictures beside each other, rows below each other; each [way, move, moment 0..1] fills its square. */
function board(show, rows, size) {
  const c = Object.assign(document.createElement("canvas"), { width: size * rows[0].length, height: size * rows.length }), draw = c.getContext("2d"); draw.fillStyle = GROUND; draw.fillRect(0, 0, c.width, c.height); draw.imageSmoothingEnabled = false;
  rows.forEach((row, y) => row.forEach(([way, clip, at], x) => {
    const p = show.picture(way, clip, Math.min(show.frames(clip) - 1, Math.floor(at * show.frames(clip)))), [l, t, r, b] = boxOf({ ...p, foot: [0, 0] }); if (r < l) return;
    const fit = (size * 0.92) / Math.max(r - l, b - t), k = fit >= 1 ? Math.floor(fit) : fit; draw.drawImage(canvasOf(p), l, t, r - l, b - t, Math.round(x * size + (size - (r - l) * k) / 2), Math.round(y * size + size * 0.96 - (b - t) * k), (r - l) * k, (b - t) * k);
  }));
  return c.toDataURL("image/jpeg", 0.85);
}
export const sheetThumb = (show, size) => board(show, [[[show.person ? 1 : 0, show.first, show.first === "idle" ? 0 : 0.4]]], size);
/** For the AI: once round it, and below that the moves it was asked for. */
export function sheetBoard(show, size = 224) {
  const n = Math.min(8, show.ways), round = Array.from({ length: n }, (_, i) => [Math.round((i * show.ways) / n), show.first, 0]), moves = show.person ? [...new Set([["idle", "walk"].includes(show.first) ? "strike" : show.first, "walk"])] : show.frames(show.first) > 1 ? [show.first] : [], some = Array.from({ length: n }, (_, i) => { const m = moves[Math.floor((i * moves.length) / n)], per = n / moves.length; return [show.person ? 1 : 0, m, (i % per) / per]; });
  return board(show, moves.length ? [round, some] : [round], size);
}
