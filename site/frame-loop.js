// One animation loop that can be stopped and started without ever running twice.
export function frameLoop(step, ask = (f) => requestAnimationFrame(f), drop = (id) => cancelAnimationFrame(id)) {
  let running = false, waiting = 0;
  const tick = (now) => { if (!running) return; step(now); if (running) waiting = ask(tick); };
  return (on) => {
    if (on === running) return;
    running = on;
    if (on) waiting = ask(tick); else drop(waiting);
  };
}
