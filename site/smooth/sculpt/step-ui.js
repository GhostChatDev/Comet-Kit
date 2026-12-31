// Block-out, Sculpt, Retopology, Texture inside the Studio: openSculpt(root). Four steps on one
// build; going back keeps every choice. One control at a time, so it fits a thumb.
import { SLIDERS, CHOICES, COLOURS, NETS, FIRST_WORDS, newBuild, checkBuild, personOf } from "./step-build.js";
import { createEngine } from "./step-engine.js";
import { createStepView } from "./step-view.js";

const STORE = "comet-sculpt", PREVIEW = 256, SHARP = 768;
const STEPS = [
  ["block", "Block-out", "The big forms first: how tall, how broad, how old. Everything after stands on this."],
  ["sculpt", "Sculpt", "The true form in clay: face, hair, clothes and hands."],
  ["net", "Retopology", "The net a game draws. Fewer faces run on more phones."],
  ["paint", "Texture", "Colours, cloth and wear, painted onto the net. Then it can move."],
];
const el = (tag, props = {}, ...kids) => { const { data, ...rest } = props, e = Object.assign(document.createElement(tag), rest); for (const [k, v] of Object.entries(data || {})) e.setAttribute(k, v); e.append(...kids); return e; };
const number = (n) => n.toLocaleString("en");

export function openSculpt(root, { engine = createEngine(), view: makeView = createStepView, store = localStorage } = {}) {
  let build = newBuild(), step = 0, chosen = {}, undo = [], turn = 0, later = 0, look = "full", shown = {}, painted = null, fileUrl = null;
  try { const kept = JSON.parse(store.getItem(STORE) || "null"); if (kept) build = checkBuild(kept).build; } catch { /* a new one then */ }

  const words = el("input", { type: "text", id: "sc-words", value: build.words, maxLength: 300, autocomplete: "off", placeholder: FIRST_WORDS, data: { "aria-label": "Who to make", enterkeyhint: "go" } });
  const say = el("form", { className: "say" }, words, el("button", { type: "submit", className: "btn primary", textContent: "Make" }));
  const heard = el("p", { className: "status", id: "sc-heard" }), about = el("p", { className: "status", id: "sc-about" });
  const tabs = STEPS.map(([key, name], i) => el("button", { type: "button", className: "sc-step", onclick: () => go(i), data: { "data-step": key } }, el("b", { textContent: i + 1 }), name));
  const canvas = el("canvas", { id: "sc-stage", tabIndex: 0, data: { role: "img", "aria-label": "Your person in 3D. Drag or use the arrow keys to turn, plus and minus to come closer." } });
  const face = el("button", { type: "button", className: "btn sc-face", textContent: "Face", onclick: () => { const on = face.getAttribute("aria-pressed") !== "true"; face.setAttribute("aria-pressed", on); view?.face(on); }, data: { "aria-pressed": "false" } });
  const status = el("p", { className: "status", id: "sc-status", data: { role: "status", "aria-live": "polite" } });
  const bar = el("div", { className: "sc-bar" }), chips = el("div", { className: "sc-chips", data: { role: "group", "aria-label": "What to change" } }), control = el("div", { className: "sc-control" });
  const back = el("button", { type: "button", className: "btn", id: "sc-undo", textContent: "Undo", onclick: () => { if (undo.length) { build = undo.pop(); words.value = build.words; changed(false); } } });
  const next = el("button", { type: "button", className: "btn primary", id: "sc-next", onclick: () => (step < 3 ? go(step + 1) : save(false)) });
  const flat = el("button", { type: "button", className: "btn", id: "sc-flat", textContent: "Save for a cartoon game", hidden: true, onclick: () => save(true) });
  const link = el("a", { className: "btn primary", id: "sc-link", hidden: true, download: "person.glb", textContent: "Get the file" });
  const other = el("a", { className: "sc-other", id: "from-steps", href: "#all", textContent: "Make something else" });
  const wrap = (cls, ...kids) => el("div", { className: cls }, ...kids);
  root.replaceChildren(say, heard, wrap("sc-steps", ...tabs), about, wrap("sc-stage", canvas, face), status, bar, control, chips, wrap("row sc-end", back, flat, link, next), other);
  let view = null;
  try { view = makeView(canvas); } catch { canvas.hidden = true; }

  const tell = (text, bad = false) => { status.textContent = text; status.className = bad ? "status error" : "status"; };
  const keep = () => { try { store.setItem(STORE, JSON.stringify(build)); } catch { /* it lasts until the page is closed */ } };
  function changed(remember = true, before = null) {
    if (remember && before) { undo.push(before); if (undo.length > 40) undo.shift(); }
    back.disabled = !undo.length; link.hidden = true;
    keep(); controls();
    clearTimeout(later);
    later = setTimeout(work, step ? 350 : 0);
  }
  const set = (group, key, value) => { const before = structuredClone(build); if (group) build[group][key] = value; else build[key] = value; changed(true, before); };

  /** Makes what the step on the screen shows. A newer wish always wins. */
  async function work() {
    const mine = (turn += 1), now = step, fresh = () => mine === turn, wish = structuredClone(build), began = performance.now();
    if (engine.busy()) engine.stop();
    const slow = setTimeout(() => fresh() && tell(["Making the forms...", "Sculpting...", "Laying the net...", "Painting..."][now]), 250);
    try {
      const tall = (wish.block.height || personOf(wish).shown.height) / 100, done = () => `${((performance.now() - began) / 1000).toFixed(1)} s`;
      if (now === 0) {
        const { meshes, report } = await engine.block(wish);
        if (!fresh()) return;
        view?.show({ meshes, tall: report.height });
        tell(`${Math.round(report.height * 100)} cm tall, ${report.heads.toFixed(1)} heads.`);
      } else if (now === 1) {
        const { meshes, report } = await engine.sculpt(wish);
        if (!fresh()) return;
        view?.show({ meshes, tall });
        tell(`Clay ready in ${done()}. ${number(report.triangles)} triangles.`);
      } else if (now === 2) {
        const { meshes, lines, report } = await engine.net(wish);
        if (!fresh()) return;
        view?.show({ meshes, lines, tall });
        tell(`${number(report.triangles)} triangles with hair and boots, ${number(report.body)} of them the body. ${Math.round(report.fourSided * 100)}% of the body is four sided. ${report.bones} bones.`);
      } else {
        const { meshes } = await engine.texture(wish, PREVIEW, (n) => fresh() && tell(`Painting... ${n} of 3 parts`));
        const rig = await engine.rig(wish, meshes.map(({ map, normalMap, roughMap, ...form }) => form));
        if (!fresh()) return;
        painted = { meshes: meshes.map((m) => ({ ...m, painted: true })), rig, tall };
        view?.show({ ...painted, mode: look });
        tell(`Painted in ${done()}. Making it sharp...`);
        // Nobody waits for the sharp pictures: they come in when the hands are still for a moment.
        await new Promise((ready) => { setTimeout(ready, 900); });
        if (!fresh()) return;
        const fine = await engine.texture(wish, SHARP);
        if (!fresh()) return;
        painted = { meshes: fine.meshes.map((m) => ({ ...m, painted: true })), rig, tall };
        view?.show({ ...painted, mode: look });
        tell(`Ready in ${done()}.`);
      }
      if (!view) tell("This browser can not show 3D. You can still save the file.", true);
    } catch (err) {
      if (fresh() && err.message !== "stopped") tell(`That did not work: ${err.message}`, true);
    } finally { clearTimeout(slow); }
  }

  async function save(cartoon) {
    const mine = (turn += 1), wish = structuredClone(build), size = cartoon ? PREVIEW : NETS[wish.net].size, fresh = () => mine === turn;
    if (engine.busy()) engine.stop();
    next.disabled = flat.disabled = true; link.hidden = true;
    try {
      tell(size > 512 ? "Painting the big pictures. This takes a minute or more; keep the page open." : "Making the file...");
      const { meshes } = await engine.texture(wish, size, (n) => fresh() && tell(`Making the file... ${n} of 3 parts`));
      const { file, report } = await engine.file(wish, meshes, { flat: cartoon });
      if (!fresh()) return;
      if (fileUrl) URL.revokeObjectURL(fileUrl);
      fileUrl = URL.createObjectURL(new Blob([file], { type: "model/gltf-binary" }));
      Object.assign(link, { href: fileUrl, hidden: false, download: cartoon ? "person-cartoon.glb" : "person.glb" });
      tell(`Ready: ${(report.bytes / 1e6).toFixed(1)} MB, ${number(report.triangles)} triangles, ${report.bones} bones, moves: ${report.moves.join(", ")}. It opens in Godot.`);
    } catch (err) {
      if (fresh() && err.message !== "stopped") tell(`The file could not be made: ${err.message}`, true);
    } finally { next.disabled = flat.disabled = false; }
  }

  const button = (text, on, act, extra = {}) => el("button", { type: "button", className: "btn", textContent: text, onclick: act, ...extra, data: { "aria-pressed": String(on), ...extra.data } });
  /** The chips of this step, and the one control of the chosen chip. */
  function controls() {
    const group = STEPS[step][0], at = document.activeElement?.dataset?.key;
    shown = personOf(build).shown;
    tabs.forEach((t, i) => (i === step ? t.setAttribute("aria-current", "step") : t.removeAttribute("aria-current")));
    about.textContent = STEPS[step][2];
    next.textContent = step < 3 ? `Next: ${STEPS[step + 1][1]}` : "Save for Godot"; flat.hidden = step < 3; back.disabled = !undo.length; say.hidden = heard.hidden = step > 0;
    bar.replaceChildren(); chips.replaceChildren(); control.replaceChildren();
    if (group === "paint") {
      bar.append(...["idle", "walk", "strike"].map((m) => button({ idle: "Stand", walk: "Walk", strike: "Strike" }[m], false, () => { look = "full"; if (painted) view?.show({ ...painted, mode: look }); view?.play(m); controls(); })),
        ...Object.entries({ full: "Full", colour: "Colour", normal: "Relief", rough: "Shine" }).map(([k, name]) => button(name, look === k, () => { look = k; if (painted) view?.show({ ...painted, mode: k }); controls(); })));
    }
    if (group === "net") { chips.append(...Object.entries(NETS).map(([k, n]) => button(n.label, build.net === k, () => set(null, "net", k), { data: { "data-key": k } }))); control.append(el("p", { className: "status", textContent: `Pictures of ${NETS[build.net].size} x ${NETS[build.net].size} dots in the file.` })); return; }
    const own = { ...(group === "sculpt" ? { ...CHOICES, ...(shown.woman ? {} : { beard: { label: "Beard" } }), freckles: { label: "Freckles" } } : {}), ...(group === "paint" ? { ...Object.fromEntries(Object.entries(COLOURS).filter(([k]) => !shown.unseen.includes(k)).map(([k, label]) => [k, { label, colour: true }])), ...(shown.unseen.includes("leather") ? {} : { leather: { label: "Leather" } }) } : {}) };
    const all = { ...own, ...SLIDERS[group] }, key = all[chosen[group]] ? chosen[group] : Object.keys(all)[0], one = all[key];
    chips.append(...Object.entries(all).map(([k, s]) => button(s.label, k === key, () => { chosen[group] = k; controls(); chips.querySelector(`[data-key="${k}"]`)?.focus(); }, { data: { "data-key": k } })));
    if (group === "sculpt" && CHOICES[key]) control.append(wrap("sc-chips", ...Object.entries(CHOICES[key].list).map(([k, name]) => button(name, shown[key] === k, () => set(group, key, k)))));
    else if (["beard", "freckles", "leather"].includes(key)) control.append(wrap("sc-chips", button("With", shown[key], () => set(group, key, true)), button("Without", !shown[key], () => set(group, key, false))));
    else if (one.colour) {
      const field = el("input", { type: "color", value: shown[{ hair: "hairColour", hat: "hatColour" }[key] || key], data: { "aria-label": `${one.label} colour` } });
      field.addEventListener("change", () => set(group, key, field.value));
      control.append(el("label", { className: "sc-colour" }, `${one.label} `, field));
    } else {
      const value = build[group][key] ?? shown[key], out = el("output", { textContent: one.unit || one.low > 1 ? `${value}${one.unit}` : `${value > 0 && one.low < 0 ? "+" : ""}${Math.round(value * 100)}` });
      const range = el("input", { type: "range", min: one.low, max: one.high, step: one.step, value, data: { "aria-label": one.label, "data-key": key } });
      let before = null;
      range.addEventListener("input", () => { before ||= structuredClone(build); build[group][key] = Number(range.value); out.textContent = one.unit || one.low > 1 ? `${range.value}${one.unit}` : `${range.value > 0 && one.low < 0 ? "+" : ""}${Math.round(range.value * 100)}`; if (!step) { keep(); clearTimeout(later); later = setTimeout(work, 30); } });
      range.addEventListener("change", () => { const was = before; before = null; changed(true, was || structuredClone(build)); control.querySelector("input")?.focus(); });
      control.append(el("label", { className: "sc-slider" }, el("span", {}, one.label, out), range));
      if (at === key && document.activeElement?.type !== "range" && chips.contains(document.activeElement) === false) chips.querySelector(`[data-key="${key}"]`)?.focus();
    }
  }
  function go(to) { step = to; painted = to === 3 ? painted : null; link.hidden = true; controls(); clearTimeout(later); work(); }
  function hear() {
    const { understood, unknown } = personOf(build);
    heard.textContent = `${understood.length ? `Understood: ${understood.join(", ")}.` : "Say who: a tall old man with a white beard and a red jacket."}${unknown.length ? ` Not understood: ${unknown.join(", ")}.` : ""}`;
  }
  say.addEventListener("submit", (e) => { e.preventDefault(); const before = structuredClone(build); build = { ...newBuild(words.value.trim() || FIRST_WORDS), net: build.net }; words.value = build.words; hear(); changed(true, before); });
  hear(); controls(); work();
  return { get build() { return build; }, close() { engine.stop(); } };
}
