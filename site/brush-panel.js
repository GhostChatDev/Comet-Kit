// The Paint button of Make and Moves and what it opens: brush, fill, eraser, colours, both sides at once, undo, redo and
// "Back to the original". One finger paints and two turn; a drag that starts beside the hero turns it too.
import { emptyBrush, fillPiece, isEmpty, openBrush, packBrush } from "./brush-paint.mjs";

const COLOURS = [["Red", "#c8372d"], ["Orange", "#ec8a2f"], ["Yellow", "#f2cf4a"], ["Green", "#4fa548"], ["Teal", "#2f9c95"], ["Blue", "#3b78d8"], ["Purple", "#8457c2"], ["Pink", "#ec7fae"],
  ["Skin", "#eebf98"], ["Brown", "#7a4b2b"], ["Black", "#20222c"], ["Grey", "#98a0ac"], ["White", "#ffffff"]];
const TOOLS = [["brush", "Brush"], ["fill", "Fill"], ["eraser", "Eraser"]], SIZES = [[1, "Small"], [2, "Middle"], [3, "Big"]], KEEP = 40, STEP = 5;

const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
const button = (text, more = {}) => make("button", { type: "button", className: "btn", textContent: text, ...more });

/**
 * `place` gets the button and the panel. `raw()` is the drawn hero with no paint; `changed(fill)` is told after each stroke
 * (`fill`: the colour of a piece changed, so the hero must be built again); `opened(on)` when painting starts and ends.
 */
export function createBrushPanel({ viewer, canvas, place, raw, changed, opened }) {
  let paint = emptyBrush(), on = false, tool = "brush", size = 2, both = true, hex = COLOURS[0][1], past = [], next = [], before = null, stroke = null, waiting = 0, last = null;
  const said = make("p", { className: "muted" });
  said.setAttribute("role", "status");
  const start = button("Paint", { className: "btn grow", id: "paint" }), panel = make("div", { className: "brush", id: "brush", hidden: true });
  const press = (list, value) => list.forEach(([b, v]) => b.setAttribute("aria-pressed", String(v === value)));
  const tools = TOOLS.map(([id, label]) => [button(label), id]), sizes = SIZES.map(([n, label]) => { const b = button("", { title: `${label} brush` }); b.setAttribute("aria-label", `${label} brush`); b.append(make("i", { className: `dot dot${n}` })); return [b, n]; });
  const paints = COLOURS.map(([name, value]) => { const b = make("button", { type: "button", className: "ink", title: name }); b.style.background = value; b.setAttribute("aria-label", name); return [b, value]; });
  const own = make("input", { type: "color", value: hex, className: "ink", title: "Any colour" });
  own.setAttribute("aria-label", "Any colour");
  const sides = button("Both sides"), undo = button("Undo"), redo = button("Redo"), back = button("Back to the original"), done = button("Done", { className: "btn primary grow" });
  const row = (...inside) => make("div", { className: "row wrap" }, ...inside), group = (label, list) => { const g = make("div", { className: "row" }, ...list.map(([b]) => b)); g.setAttribute("role", "group"); g.setAttribute("aria-label", label); return g; };
  const inks = make("div", { className: "inks" }, ...paints.map(([b]) => b), own);
  panel.append(row(group("Tool", tools), group("Brush size", sizes)), inks, row(sides, undo, redo, back), said, row(done));
  place.append(make("div", { className: "row" }, start), panel);

  const HELP = { brush: "One finger paints, two fingers turn.", fill: "Tap a piece to fill it.", eraser: "Rub the paint off. Tap a filled piece to clean it." };
  function show() {
    press(tools, tool); press(sizes, size); press(paints, hex);
    own.value = hex;
    sides.setAttribute("aria-pressed", String(both));
    undo.disabled = !past.length; redo.disabled = !next.length; back.disabled = isEmpty(paint);
    said.textContent = `${tool === "brush" && raw().planes ? "Low poly is painted one flat side at a time. Two fingers turn." : HELP[tool]}`;
  }
  const snap = () => JSON.stringify(packBrush(paint));
  function finish(was, fill) {
    past = [...past, was].slice(-KEEP);
    next = [];
    show();
    changed(fill);
  }
  function go(from, to) {
    if (!from.length) return;
    to.push(snap());
    paint = openBrush(JSON.parse(from.pop()));
    show();
    changed(true);
  }

  // A stroke: every spot between two places of the finger, a few steps at a time so the page keeps up.
  function work() {
    waiting = 0;
    if (!stroke) return;
    const names = new Set(), until = performance.now() + 14;
    while (stroke.points.length && performance.now() < until) {
      const spot = viewer.spotAt(...stroke.points.shift());
      if (spot) for (const n of viewer.touch(spot, { size, both, hex: tool === "eraser" ? null : hex }) || []) names.add(n);
    }
    if (names.size) { stroke.changed = true; viewer.layPaint(null, names); }
    if (stroke.points.length) waiting = requestAnimationFrame(work);
  }
  const hand = {
    down(x, y) {
      const spot = viewer.spotAt(x, y);
      if (!spot) return false;
      before = snap();
      if (tool === "fill" || (tool === "eraser" && !viewer.touch(spot, { size, both, hex: null }))) {
        const was = before, filled = tool === "fill" || paint.fills.size;
        stroke = { points: [], changed: false, tap: () => filled && fillPiece(paint, raw(), spot.name, spot.own, tool === "fill" ? hex : null, both) && finish(was, true) };
      } else stroke = { points: [[x, y]], changed: tool === "eraser" };
      last = [x, y];
      if (tool === "eraser" && stroke.changed) viewer.layPaint(null);
      work();
      return true;
    },
    move(x, y) {
      if (!stroke || tool === "fill") return;
      const far = Math.hypot(x - last[0], y - last[1]), steps = Math.max(1, Math.ceil(far / STEP));
      for (let i = 1; i <= steps; i += 1) stroke.points.push([last[0] + ((x - last[0]) * i) / steps, last[1] + ((y - last[1]) * i) / steps]);
      last = [x, y];
      waiting ||= requestAnimationFrame(work);
    },
    up() {
      if (!stroke) return;
      while (stroke.points.length) work();
      const { tap, changed: did } = stroke;
      stroke = null;
      if (did) { viewer.layPaint(null); finish(before, false); } else tap?.();
    },
    cancel() { // a second finger came: this was to turn, not to paint
      if (!stroke) return;
      stroke = null;
      paint = openBrush(JSON.parse(before));
      viewer.layPaint(paint);
      changed(false); // the page holds on to this paint, not to the given-up one
    },
  };

  function open(yes) {
    if (on === yes) return;
    on = yes;
    panel.hidden = !on;
    start.parentElement.hidden = on;
    canvas.style.touchAction = on ? "none" : "";
    canvas.style.cursor = on ? "crosshair" : "";
    viewer.setHand(on ? hand : null);
    opened(on);
    show();
  }
  for (const [b, id] of tools) b.addEventListener("click", () => { tool = id; show(); });
  for (const [b, n] of sizes) b.addEventListener("click", () => { size = n; if (tool === "fill") tool = "brush"; show(); });
  for (const [b, value] of paints) b.addEventListener("click", () => { hex = value; if (tool === "eraser") tool = "brush"; show(); });
  own.addEventListener("input", () => { hex = own.value.toLowerCase(); if (tool === "eraser") tool = "brush"; show(); });
  sides.addEventListener("click", () => { both = !both; show(); });
  undo.addEventListener("click", () => go(past, next));
  redo.addEventListener("click", () => go(next, past));
  back.addEventListener("click", () => { const was = snap(); paint = emptyBrush(); finish(was, true); });
  start.addEventListener("click", () => open(true));
  done.addEventListener("click", () => open(false));

  return {
    open, on: () => on, now: () => paint, kept: () => packBrush(paint), refresh: () => on && show(),
    /** Another hero, or the same one from the save: its own paint, and nothing to undo. */
    load(kept) { paint = openBrush(kept); past = []; next = []; if (on) show(); },
  };
}
