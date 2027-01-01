// Painting by hand on the stage of site/painted.html: fill a piece, paint over it, take a colour, clean it, both sides at once.
// What is painted goes into the recipe (painted/people/touch.js), so it is saved, undone and carried through every move with it.
import { kitUrl } from "./kit-paths.js";
import { TRAY } from "./painted-colours.js";

const load = async (name) => import(await kitUrl(`./painted/people/${name}.js`));
const [touch, { person }, { FEET }] = await Promise.all(["touch", "person", "sheet"].map(load));
const make = (tag, how = {}, ...inside) => { const e = Object.assign(document.createElement(tag), how); e.append(...inside); return e; };
const TOOLS = { brush: "Brush", fill: "Fill", take: "Take a colour", clean: "Clean" }, WIDE = { 9: "Thin", 20: "Medium", 42: "Thick" }, PARTS = { all: "All", head: "Head", body: "Body", legs: "Legs" };
const HELP = { brush: "Paint on the picture. The brush stays on the piece where you begin.", fill: "Tap a piece to give it this colour.", take: "Tap a place to paint on with its colour.", clean: "Tap a piece to take your paint off it." };
const MOST = 400, LONG = 300;

/** The thing of the recipe that a painted form belongs to: "near leg/shoes/0" -> "shoes". */
export const thingOf = (on) => (["head", "near hand", "far hand"].includes(on) ? "skin" : on.split("/")[1] || on);

/** view = the canvas, show = its stage, box = where the tools go. change(paint) gives the recipe new paint; closer() asks for a new picture. */
export function handBrush(view, show, box, { change, closer }) {
  const now = { on: false, tool: "brush", size: 20, part: "all", colour: TRAY.other[0], both: false, forms: [], r: null, figure: null, form: null, points: [], wait: [] };
  const sheet = make("canvas"), hint = make("p", { className: "hint" }); hint.setAttribute("role", "status");
  const say = (text) => { hint.textContent = text || HELP[now.tool]; };
  const button = (text, on, tap, more = {}) => { const b = make("button", { type: "button", className: "btn", textContent: text, ...more }); if (on !== null) b.setAttribute("aria-pressed", String(on)); b.addEventListener("click", tap); return b; };
  const group = (name, ...inside) => { const g = make("div", { className: "chips" }, ...inside); g.setAttribute("role", "group"); g.setAttribute("aria-label", name); return g; };
  const choose = (name, list, key, then) => group(name, ...Object.entries(list).map(([v, text]) => button(text, String(now[key]) === v, () => { now[key] = key === "size" ? Number(v) : v; draw(); then?.(); })));

  function draw() {
    const held = [...box.querySelectorAll("button, input")].indexOf(document.activeElement), pick = make("input", { type: "color", value: now.colour, ariaLabel: "Any colour" }); pick.addEventListener("input", () => { now.colour = pick.value; for (const d of box.querySelectorAll(".dot")) d.setAttribute("aria-pressed", "false"); });
    const dots = [...TRAY.other, ...TRAY.skin.slice(0, 3)].map((c) => { const b = button("", c === now.colour, () => { now.colour = c; if (now.tool === "take" || now.tool === "clean") now.tool = "brush"; draw(); }, { className: "dot", ariaLabel: `Paint ${c}` }); b.style.background = c; return b; });
    box.replaceChildren(choose("Tool", TOOLS, "tool"), hint, make("div", { className: "tray" }, pick, ...dots), ...(now.tool === "brush" ? [choose("How wide", WIDE, "size")] : []), choose("Come closer", PARTS, "part", () => { aim(); closer(); }),
      group("More", button("Both sides", now.both, () => { now.both = !now.both; draw(); }), button("Back to the original", null, () => { if (now.r.paint.length) change([]); say("All your paint is off. Undo brings it back."); }, { disabled: !now.r?.paint.length })));
    say(); if (held >= 0) box.querySelectorAll("button, input")[held]?.focus({ preventScroll: true });
  }
  // What the stage shows, in the figure's own units: all of them, or one part as large as it fits.
  function aim() {
    if (!now.on) return show.aim(null);
    const { bones: J, face: [fx, fy, fw, fh], ground } = now.figure, hip = J.nearLeg.hip[1], middle = (J.nearLeg.hip[0] + J.farLeg.hip[0]) / 2, all = now.forms.flatMap((f) => f.line.map((p) => touch.toBoard(f, p))), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
    const square = (top, low) => [middle - (low - top) * .6, top, middle + (low - top) * .6, low], far = (list, how) => list.reduce((a, b) => how(a, b));
    const [l, t, r, b] = { all: () => [far(xs, Math.min) - 20, far(ys, Math.min) - 20, far(xs, Math.max) + 20, ground + 40], head: () => [fx - 20, fy - 60, fx + fw + 20, fy + fh + 10], body: () => square(fy + fh - 40, hip + 90), legs: () => square(hip - 60, ground + 30) }[now.part]();
    // painted is what the whole stage shows, a little more than asked
    const s = Math.min(view.clientWidth * .94 / (r - l), view.clientHeight * .92 / (b - t)), w = view.clientWidth / s + 8, h = view.clientHeight / s + 8;
    now.at = [(l + r - w) / 2, (t + b - h) / 2, w, h].map(Math.round); show.aim([l - FEET[0], t - FEET[1], r - FEET[0], b - FEET[1]]);
  }

  const both = (one) => [one, now.both && touch.otherSide(one, now.forms)].filter(Boolean);
  const stroke = () => both(touch.brushed(now.form, now.colour, now.size, now.points));
  // The line is seen at once, laid over the picture until the painter has painted it in.
  function preview(c, { x, y, s }) {
    const list = [...now.wait, ...(now.form ? stroke() : [])]; if (!list.length) return;
    sheet.width = c.canvas.width; sheet.height = c.canvas.height; const d = sheet.getContext("2d");
    for (const one of list) {
      const i = now.forms.findLastIndex((f) => f.key === one.on), f = now.forms[i]; if (!f) continue;
      const trace = (g) => { d.setTransform(s, 0, 0, s, x - FEET[0] * s, y - FEET[1] * s); d.transform(...g.m); d.beginPath(); g.line.forEach(([u, v]) => d.lineTo(u, v)); d.closePath(); };
      d.save(); d.beginPath(); trace(f); if (!touch.together(one.on)) d.clip();
      d.translate(...f.off); d.strokeStyle = one.colour; d.lineWidth = one.size * .9; d.lineCap = d.lineJoin = "round"; d.beginPath(); one.line.forEach(([u, v]) => d.lineTo(u, v)); d.lineTo(one.line.at(-1)[0] + .5, one.line.at(-1)[1]); d.stroke(); d.restore();
      d.globalCompositeOperation = "destination-out"; for (const g of now.forms.slice(i + 1)) if (g.key !== one.on) { trace(g); d.fill(); } d.globalCompositeOperation = "source-over"; d.setTransform(1, 0, 0, 1, 0, 0);
    }
    c.drawImage(sheet, 0, 0);
  }

  const at = (e) => { const [x, y] = show.place(e.clientX, e.clientY); return [x + FEET[0], y + FEET[1]]; };
  const add = (paint, text) => { if (now.r.paint.length + paint.length > MOST) return say("There is no more room for paint. Fill or clean a piece first."); now.wait.push(...paint.filter((one) => one.line)); change([...now.r.paint, ...paint]); say(text); };
  view.addEventListener("pointerdown", (e) => {
    if (!now.on || now.form || e.button) return; e.preventDefault();
    const spot = at(e), form = touch.formAt(now.forms, spot); if (!form) return say("Touch the person, not the air.");
    if (now.tool === "take") { now.colour = touch.colourAt(now.r.paint, form, spot); now.tool = "brush"; draw(); return say("Got it. Paint on."); }
    if (now.tool === "brush") { now.form = form; now.points = [touch.toForm(form, spot)]; view.setPointerCapture(e.pointerId); return; }
    const mine = both(touch.filled(form, now.colour)), left = now.r.paint.filter((one) => !mine.some((m) => m.on === one.on));
    if (now.tool === "fill") change([...left, ...mine]); else if (left.length < now.r.paint.length) change(left); else say("There is none of your paint on this piece.");
  });
  view.addEventListener("pointermove", (e) => {
    if (!now.form) return; const p = touch.toForm(now.form, at(e)), q = now.points.at(-1); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 4) return;
    now.points.push(p); if (now.points.length > LONG) now.points = now.points.filter((_, i) => i % 2 === 0 || i === now.points.length - 1);
  });
  // A stroke is not a swipe. Without this the browser takes it for one, and swallows a tap on a button right after it.
  view.addEventListener("touchstart", (e) => { if (now.on) e.preventDefault(); }, { passive: false });
  const lift = () => { if (!now.form) return; const list = stroke(); now.form = null; add(list); };
  view.addEventListener("pointerup", lift); view.addEventListener("pointercancel", () => { now.form = null; });

  return {
    on: () => now.on,
    /** What the painter shall paint for the stage. */
    wish: () => ({ at: now.at, wide: Math.round(Math.min(1100, view.clientWidth * Math.min(2, devicePixelRatio || 1))) }),
    /** A new recipe: where its forms are. */
    wear(r) { now.r = r; now.form = null; now.wait = now.wait.filter((w) => r.paint.some((one) => one.on === w.on && one.line && String(one.line) === String(w.line))); if (!now.on) return; now.figure = person(r); now.forms = touch.formsOf(now.figure); aim(); const back = [...box.querySelectorAll("button")].at(-1); if (back) back.disabled = !r.paint.length; },
    /** The painted picture is there: the lines laid over it can go. */
    arrived() { now.wait = []; },
    open(yes) { now.on = yes; now.wait = []; now.form = null; box.hidden = !yes; view.classList.toggle("by-hand", yes); show.over(yes ? preview : null); this.wear(now.r); if (yes) draw(); else aim(); },
  };
}
