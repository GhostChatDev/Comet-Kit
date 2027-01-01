// A background on the create page: a camera walks past its layers, what flies in front drifts by itself; drag to walk by hand.
const wrap = (v, size) => ((v % size) + size) % size;
let turning = 0, drop = null;
export function stopLayers() { cancelAnimationFrame(turning); drop?.abort(); }

const canvasOf = ({ data, width, height }) => { const c = Object.assign(document.createElement("canvas"), { width, height }); c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data.buffer ?? data), width, height), 0, 0); return c; };
const half = (layers) => layers.map((l) => { const c = Object.assign(document.createElement("canvas"), { width: l.picture.width / 2, height: l.picture.height / 2 }), d = c.getContext("2d"); d.drawImage(canvasOf(l.picture), 0, 0, c.width, c.height); return { ...l, c }; });
function draw(pen, layers, camera, seconds, wide, high) {
  for (const { c, scroll, drift = [0, 0] } of layers) {
    const k = high / c.height, W = c.width * k, x = -wrap(camera * scroll - (drift[0] * seconds) / 2, c.width) * k, y = drift[1] ? wrap((drift[1] * seconds) / 2, c.height) * k : 0;
    for (const top of y ? [y - high, y] : [0]) for (let left = x; left < wide; left += W) pen.drawImage(c, left, top, W + 0.5, high);
  }
}
export function playLayers(canvas, show) {
  stopLayers(); drop = new AbortController(); const { signal } = drop, layers = half(show.layers), pen = canvas.getContext("2d"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let camera = 0, seconds = 0, held = null, before = 0;
  canvas.addEventListener("pointerdown", (e) => { held = e.clientX; canvas.setPointerCapture(e.pointerId); }, { signal });
  canvas.addEventListener("pointermove", (e) => { if (held !== null) { camera -= ((e.clientX - held) * 540) / canvas.clientHeight; held = e.clientX; } }, { signal });
  for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, () => { held = null; }, { signal });
  canvas.addEventListener("keydown", (e) => { const by = { ArrowLeft: -40, ArrowRight: 40 }[e.key]; if (by) { e.preventDefault(); camera += by; } }, { signal });
  (function step(now) {
    turning = requestAnimationFrame(step); const t = Math.min(0.05, ((now ?? 0) - (before || now || 0)) / 1000); before = now;
    if (!calm) { seconds += t; if (held === null) camera += t * 60; }
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr); if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    draw(pen, layers, camera, seconds, w, h);
  })();
}
/** Where the camera stands, each as one wide picture below the other; or one square for the list. */
export function layersPicture(show, cameras, wide, high) {
  const c = Object.assign(document.createElement("canvas"), { width: wide, height: high * cameras.length }), pen = c.getContext("2d"), layers = half(show.layers);
  cameras.forEach((camera, i) => { pen.save(); pen.beginPath(); pen.rect(0, i * high, wide, high); pen.clip(); pen.translate(0, i * high); draw(pen, layers, camera, 0, wide, high); pen.restore(); });
  return c.toDataURL("image/jpeg", 0.85);
}
