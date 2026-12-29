// Buttons and keys of the game sample -> one input for each fixed step.
const KEYS = { KeyJ: "jab", KeyK: "shove", KeyL: "guard", Space: "guard" };
const WALKS = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1 };

export function sampleInput({ onReset, onTouch }) {
  const pressed = new Set(), walking = new Map(); // walking: who holds it -> -1 or 1
  const press = (name) => { onTouch(); pressed.add(name); };
  const hold = (from, way, button) => {
    onTouch();
    if (way) walking.set(from, way); else walking.delete(from);
    button?.classList.toggle("held", Boolean(way));
  };
  const release = () => { walking.clear(); pressed.clear(); document.querySelectorAll(".held").forEach((b) => b.classList.remove("held")); };

  for (const button of document.querySelectorAll("[data-press]")) {
    button.addEventListener("pointerdown", () => press(button.dataset.press));
    // detail 0: Enter or Space on the button itself (a pointer already acted on the way down).
    button.addEventListener("click", (e) => { if (!e.detail) press(button.dataset.press); });
  }
  for (const button of document.querySelectorAll("[data-walk]")) {
    const way = Number(button.dataset.walk);
    button.addEventListener("pointerdown", (e) => { button.setPointerCapture(e.pointerId); hold(e.pointerId, way, button); });
    for (const end of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(end, (e) => hold(e.pointerId, 0, button));
    button.addEventListener("keydown", (e) => { if (e.code === "Enter" || e.code === "Space") { e.preventDefault(); hold(button, way, button); } });
    for (const end of ["keyup", "blur"]) button.addEventListener(end, () => hold(button, 0, button));
    button.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Enter and Space on a button or link belong to it.
    if ((e.code === "Space" || e.code === "Enter") && e.target.closest?.("button, a")) return;
    if (e.code in KEYS || e.code in WALKS) e.preventDefault();
    if (e.code in WALKS) hold(e.code, WALKS[e.code]);
    else if (e.code in KEYS && !e.repeat) press(KEYS[e.code]);
    else if (e.code === "KeyR" && !e.repeat) onReset();
  });
  addEventListener("keyup", (e) => { if (e.code in WALKS) walking.delete(e.code); });
  addEventListener("blur", release);

  return {
    release,
    /** The input of the next step; a press counts once. */
    take() {
      const move = Math.sign([...walking.values()].reduce((sum, way) => sum + way, 0));
      const input = { move };
      for (const name of pressed) input[name] = true;
      pressed.clear();
      return input;
    },
  };
}
