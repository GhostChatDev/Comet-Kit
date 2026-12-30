// Fingers, mouse and keys on a 3D stage: drag turns with a little glide, two fingers or
// Ctrl + wheel zoom, a double tap frames the hero again, a single tap picks.
const TURN = 0.011, TIP = 0.004;

export function addGestures(canvas, { turnBy, zoomBy, home, tap }, {
  frame = (f) => requestAnimationFrame(f), cancel = (id) => cancelAnimationFrame(id),
  calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches, now = () => performance.now(),
} = {}) {
  const fingers = new Map();
  let start = null, speed = 0, moved = 0, gliding = 0, last = { at: -1e9, x: 0, y: 0 };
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
  });
  canvas.addEventListener("pointermove", (e) => {
    const finger = fingers.get(e.pointerId);
    if (!finger) return;
    const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) start = null;
    if (fingers.size === 2) {
      const before = apart();
      Object.assign(finger, { x: e.clientX, y: e.clientY });
      if (before > 0) zoomBy(apart() / before);
      return;
    }
    Object.assign(finger, { x: e.clientX, y: e.clientY });
    [speed, moved] = [dx, now()];
    turnBy(dx * TURN, dy * TIP);
  });
  canvas.addEventListener("pointerup", (e) => {
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) <= 6) {
      const twice = now() - last.at < 320 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30;
      last = { at: twice ? -1e9 : now(), x: e.clientX, y: e.clientY };
      if (twice) home();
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
