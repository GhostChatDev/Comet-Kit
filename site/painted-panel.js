// The tap panel: every word of the recipe as buttons and a colour. It changes the recipe object and says so.
import { TRAY } from "./painted-colours.js";

const make = (tag, how = {}, ...inside) => { const e = Object.assign(document.createElement(tag), how); e.append(...inside); return e; };
// [word, name, [[style or null = without, label] ...], [[extra, label] ...], first colour]
const GROUPS = {
  Body: [["build", "Build", [["slim", "Slim"], ["normal", "Normal"], ["stout", "Stout"], ["strong", "Strong"]]], ["age", "Age"], ["skin", "Skin", [], [], "#e8b18a"]],
  Face: [["mood", "Mood", [["calm", "Calm"], ["glad", "Glad"], ["joy", "Laughing"], ["kind", "Kind"], ["keen", "Keen"], ["stern", "Stern"]]], ["eyes", "Eyes", [], [["glasses", "Glasses"], ["lashes", "Lashes"], ["freckles", "Freckles"]], "#4f6b3a"], ["nose", "Nose", [["small", "Small"], ["round", "Round"], ["broad", "Broad"], ["long", "Long"]]]],
  Hair: [["hair", "Hair", [["none", "None"], ["short", "Short"], ["messy", "Messy"], ["bun", "Bun"]], [], "#6b4326"], ["beard", "Beard", [[null, "None"], ["moustache", "Moustache"], ["full", "Full"]], [], "#6b4326"], ["hat", "Hat", [[null, "None"], ["cap", "Cap"], ["toque", "Chef's hat"], ["hood", "Hood"]], [], "#4f8a5e"]],
  Clothes: [["top", "Top", [["long", "Long sleeves"], ["rolled", "Rolled up"], ["bare", "Bare arms"]], [["wrap", "Wrapped"]], "#5f8f8a"], ["legs", "Legs", [["long", "Trousers"], ["short", "Shorts"], ["skirt", "Skirt"]], [], "#5b5478"], ["apron", "Apron", [[null, "None"], ["on", "Apron"]], [["patch", "Patch"]], "#e6d3a8"], ["belt", "Belt", [[null, "None"], ["on", "Belt"], ["sash", "Sash"]], [], "#6e3a2c"], ["scarf", "Scarf", [[null, "None"], ["neck", "Scarf"], ["tails", "Flying"], ["shawl", "Shawl"]], [], "#b8433c"], ["shoes", "Shoes", [["low", "Shoes"], ["boots", "Boots"], ["wraps", "Wrapped"]], [], "#6e4630"]],
  Hands: [["item", "Holds", [[null, "Nothing"], ["sword", "Sword"], ["hammer", "Hammer"], ["stick", "Stick"], ["peel", "Baker's peel"], ["pinwheel", "Pinwheel"]]], ["other", "Other hand", [["hip", "On the hip"], ["open", "Open"], ["sign", "Ninja sign"], ["basket", "Basket"]]]],
};

/** Draws the panel into `box`. change(edit) is called with a function that edits the recipe; quick = while a colour is being dragged. */
export function panel(box, change) {
  let open = "Body", r = null;
  const tabs = make("div", { className: "tabs" }), rows = make("div", { className: "rows" }); tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "What to change"); box.replaceChildren(tabs, rows);
  const button = (text, on, tap) => { const b = make("button", { type: "button", className: "btn", textContent: text }); b.setAttribute("aria-pressed", String(on)); b.addEventListener("click", tap); return b; };
  function row([word, name, styles = [], extras = [], first]) {
    const it = r[word], out = make("div", { className: "row" }); out.setAttribute("role", "group"); out.setAttribute("aria-label", name); out.append(make("h3", { textContent: name }));
    if (word === "age") { const show = make("output", { textContent: r.age }), input = make("input", { type: "range", min: 4, max: 95, value: r.age, ariaLabel: "Age" }); input.addEventListener("input", () => { show.textContent = input.value; change((n) => { n.age = Number(input.value); }, true); }); out.append(make("label", { className: "age" }, input, show)); return out; }
    const chips = make("div", { className: "chips" }), optional = styles.some(([s]) => s === null), on = !optional || (word === "item" ? Boolean(it.style) : it.on);
    for (const [style, label] of styles) chips.append(button(label, style === null ? !on : on && (style === "on" ? !it.style : it.style === style), () => change((n) => { const a = n[word]; a.on = style !== null; a.style = style === "on" ? null : style; if (!a.on) a.with = []; else if (first && !a.colour) a.colour = first; })));
    if (on) for (const [extra, label] of extras) chips.append(button(label, it.with.includes(extra), () => change((n) => { const a = n[word]; a.on = true; a.with = a.with.includes(extra) ? a.with.filter((x) => x !== extra) : [...a.with, extra]; })));
    if (chips.children.length) out.append(chips);
    if (first && on && it.style !== "none") {
      const now = it.colour || first, tray = make("div", { className: "tray" }), set = (c, quick) => change((n) => { n[word].colour = c; n[word].on = true; }, quick);
      const pick = make("input", { type: "color", value: now, ariaLabel: `${name}: any colour` }); pick.addEventListener("input", () => set(pick.value, true)); tray.append(pick);
      for (const c of TRAY[word === "skin" ? "skin" : word === "hair" || word === "beard" ? "hair" : "other"]) { const b = make("button", { type: "button", className: "dot", ariaLabel: `${name} ${c}` }); b.style.background = c; b.setAttribute("aria-pressed", String(c === now)); b.addEventListener("click", () => set(c)); tray.append(b); }
      out.append(tray);
    }
    return out;
  }
  function show(recipe) {
    if (recipe) r = recipe;
    const held = [...box.querySelectorAll("button, input")].indexOf(document.activeElement);   // a key press keeps its place
    tabs.replaceChildren(...Object.keys(GROUPS).map((g) => button(g, g === open, () => { open = g; show(); })));
    rows.replaceChildren(...GROUPS[open].map(row));
    if (held >= 0) box.querySelectorAll("button, input")[held]?.focus({ preventScroll: true });
  }
  return { show, busy: () => box.contains(document.activeElement) && document.activeElement.tagName === "INPUT" };
}

/** Somebody nobody asked for: one of the people with other clothes, colours and things. */
export function surprise(people) {
  const any = (list) => list[Math.floor(Math.random() * list.length)], r = structuredClone(any(Object.values(people)));
  for (const [word, , styles = [], , first] of Object.values(GROUPS).flat()) {
    if (word === "age" || Math.random() < .45) continue;
    const it = r[word], style = styles.length ? any(styles)[0] : it.style; it.on = style !== null || !styles.length; it.style = style === "on" ? null : style; if (!it.on) it.with = [];
    if (it.on && first) it.colour = any(TRAY[word === "skin" ? "skin" : word === "hair" || word === "beard" ? "hair" : "other"]);
  }
  r.who = "somebody"; return r;
}
