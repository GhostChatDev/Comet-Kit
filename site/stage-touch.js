// Fingers, mouse and keys on a 3D stage: drag turns with a little glide, two fingers or
// Ctrl + wheel zoom, a double tap frames the hero again, a single tap picks. While hand() gives a
// paintbrush, one finger on the hero paints and two fingers turn as well as zoom.
const TURN = 0.011, TIP = 0.004;

export function addGestures(canvas, { turnBy, zoomBy, home, tap, hand = () => null }, {
  frame = (f) => requestAnimationFrame(f), cancel = (id) => cancelAnimationFrame(id),
  calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches, now = () => performance.now(),
} = {}) {
  const fingers = new Map();
  let painting = null, start = null, speed = 0, moved = 0, gliding = 0, last = { at: -1e9, x: 0, y: 0 };
  const apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const still = () => { cancel(gliding); gliding = 0; };
  const glide = () => {
    speed *= 0.9;
    if (Math.abs(speed) < 0.6) return;
    turnBy(speed * TURN, 0);
    gliding = frame(glide);
  };

  canvas.addEventListener("pointerdown", (e) => {
    still();
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    start = fingers.size === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
    speed = 0;
    canvas.setPointerCapture?.(e.pointerId);
    if (painting) { painting.cancel(); painting = null; }
    if (fingers.size === 1 && e.button === 0 && hand()?.down(e.clientX, e.clientY)) { painting = hand(); start = null; }
  });
  canvas.addEventListener("pointermove", (e) => {
    const finger = fingers.get(e.pointerId);
    if (!finger) return undefined;
    const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
    if (painting) { Object.assign(finger, { x: e.clientX, y: e.clientY }); return painting.move(e.clientX, e.clientY); }
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) start = null;
    if (fingers.size === 2) {
      const before = apart();
      Object.assign(finger, { x: e.clientX, y: e.clientY });
      if (before > 0) zoomBy(apart() / before);
      if (hand()) turnBy((dx / 2) * TURN, (dy / 2) * TURN);
      return undefined;
    }
    Object.assign(finger, { x: e.clientX, y: e.clientY });
    [speed, moved] = [dx, now()];
    return turnBy(dx * TURN, dy * (hand() ? TURN : TIP));
  });
  canvas.addEventListener("pointercancel", () => { painting?.cancel(); painting = null; });
  canvas.addEventListener("pointerup", (e) => {
    if (painting) { painting.up(); painting = null; return; }
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) <= 6) {
      const twice = now() - last.at < 320 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30;
      last = { at: twice ? -1e9 : now(), x: e.clientX, y: e.clientY };
      if (twice && !hand()) home();
      else tap?.(e.clientX, e.clientY, e);
    } else if (!start && fingers.size === 1 && now() - moved < 80 && !calm()) glide();
    start = null;
  });
  for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, (e) => fingers.delete(e.pointerId));
  canvas.addEventListener("wheel", (e) => {
    if (!e.ctrlKey) return; // a plain wheel scrolls the page
    e.preventDefault();
    zoomBy(Math.exp(-e.deltaY * 0.01));
  }, { passive: false });
  canvas.addEventListener("keydown", (e) => {
    const act = { "+": () => zoomBy(1.15), "=": () => zoomBy(1.15), "-": () => zoomBy(1 / 1.15), 0: home }[e.key];
    if (!act || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    act();
  });
}
