// site/create.html: one box for every tool. Words or code go in; what was made, its measured plan and its files come out.
import { parseAIAnswer } from "./ai-handoff.js";
import { create, elsewhere, textToCopy } from "./create/agent.js";
import { flyingComet } from "./create/comet.js";
import { isCode, runClosed } from "./create/closed-code.js";
import { EXAMPLES } from "./create/examples.js";
import { changes, sayChanges, sayLine, wrongLines } from "./create/facts.js";
import { guess, toolOfRecipe } from "./create/guess.js";
import { progress } from "./create/kit.js";
import { makeAndMeasure } from "./create/makers.js";
import { MODELS, openRouter } from "./create/openrouter.js";
import { gameNow, picturesFor, playMove, showIdeas, showMade, thumbOf } from "./create/show.js";
import { versions } from "./create/versions.js";
import { SHORTCUTS, toolOf, TOOLS } from "./tools-list.js";

const byId = (id) => document.getElementById(id), make = (tag, how = {}, ...inside) => { const e = Object.assign(document.createElement(tag), how); e.append(...inside); return e; };
const ai = openRouter(), list = versions(), urls = [], money = (v) => `$${v < 0.01 ? v.toFixed(4) : v.toFixed(3)}`;
const comet = flyingComet(byId("comet"), document.querySelector("main"));
let now = null, made = null, only = null, picture = null, busy = false, stopped = null, shown = null; // stopped: an AbortController while something is made; shown: what was finished last

const say = (text, kind = "") => { byId("status").textContent = text; byId("status").className = kind; };
progress.say = (text) => { if (busy) say(text); };
function work(on) { busy = on; stopped = new AbortController(); for (const id of ["go", "run", "build", "mend", "fresh"]) byId(id).disabled = on; byId("stop").hidden = !on || !ai.hasKey(); document.querySelector("main").setAttribute("aria-busy", on); }
/** What was made halfway goes again: the stage, the plan and the files belong to the same thing. */
function putBack() {
  if (made === shown) return;
  made = shown; if (made) { showMade(made.show); drawParts(); return drawPlan(); }
  showIdeas(); byId("lines").replaceChildren();
}
/** One job at a time; whatever goes wrong becomes a sentence. */
async function job(run) { if (busy) return; work(true); try { await run(); } catch (err) { putBack(); say(err?.message || "That did not work.", "bad"); } finally { comet.stop(); work(false); if (made && !now) document.querySelector("main").classList.remove("ideas"); } }
/** The comet flies and counts while something is made; on a phone it comes into sight. */
function fly(step, words = "Comet is generating your prompt") { comet.start(words, step); if (matchMedia("(max-width: 860px)").matches) { document.activeElement?.blur(); byId("stage").scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } }
/** The thing the next sentence changes; a tap on another kind begins a new one. */
const changing = () => (now && (!only || only === now.id) ? now : null);
const buttons = () => { byId("go").textContent = ai.hasKey() ? (changing() ? "Change it" : "Make it") : "Copy for my AI"; byId("fresh").hidden = !now; byId("idea").placeholder = changing() ? "say what should be different" : "a wall hook for a 25 mm broom handle"; byId("ai-title").textContent = ai.hasKey() ? `Your AI: ready, ${money(ai.spent)} of $${ai.limit.toFixed(2)} used` : "Your AI: no key yet"; document.querySelector("main").classList.toggle("ideas", !now); };

// ---- the right side: plan, numbers, files ----
function drawPlan() {
  const box = byId("lines"); box.replaceChildren();
  for (const l of made.lines) {
    const state = l.ok === null ? "open" : l.ok ? "right" : "wrong", row = make("li", {}, make("span", { className: `mark ${state}`, textContent: { open: "?", right: "✓", wrong: "✗" }[state] }), make("span", { textContent: `${l.says}${l.guessed ? " (guessed)" : ""}` }));
    if (!l.always && ["number", "string"].includes(typeof l.want)) {
      const field = make("input", { type: typeof l.want === "number" ? "number" : /^#[0-9a-f]{6}$/i.test(l.want) ? "color" : "text", step: "any", value: l.want }); field.setAttribute("aria-label", `Wanted: ${l.says}`);
      field.addEventListener("change", () => changeLine(l.fact, typeof l.want === "number" ? Number(field.value) : field.value)); row.append(field);
    }
    if (state !== "right") row.append(make("small", { className: state, textContent: sayLine({ ...l, says: "", guessed: false }).slice(2) }));
    box.append(row);
  }
}
function changeLine(fact, want) {
  if (!now || want === "" || Number.isNaN(want)) return;
  // A line the person changed is theirs, no guess any more.
  now = { ...now, plan: now.plan.map((l) => (l.fact === fact ? { ...l, want, says: `${l.says.replace(/ → .*$/, "")} → ${want}`, guessed: false } : l)) };
  list.mend(now);
  job(async () => { made = shown = await makeAndMeasure(now.id, now.recipe, now.plan); drawPlan(); const wrong = wrongLines(made.lines).length; byId("mend").hidden = !wrong; say(wrong ? "Your plan changed. The thing does not fit it yet." : "It fits your plan.", wrong ? "bad" : "good"); });
}
const save = (data, name) => { const url = URL.createObjectURL(new Blob([data])); urls.push(url); make("a", { href: url, download: name }).click(); };
function drawFiles() {
  for (const url of urls.splice(0)) URL.revokeObjectURL(url);
  const box = byId("files"), tool = toolOf(now.id), one = (kind, run) => { const b = make("button", { type: "button", className: "btn", textContent: kind }); b.dataset.file = kind; b.addEventListener("click", run); return b; };
  box.replaceChildren(...Object.entries(made.files).map(([kind, [name, data]]) => one(kind, () => (typeof data === "function" ? job(async () => { say(`Making ${kind}...`); save(await data(), name); say(`${name} is saved.`, "good"); }) : save(data, name)))));
  if (tool.gives.includes("Godot") && !made.files.Godot) box.append(one("Godot", () => job(async () => { say("Packing the Godot project..."); save(await (await import("./create/godot.js")).godotZip(now.recipe), "comet-godot.zip"); say("The Godot project is saved. Unzip it and open the folder in Godot.", "good"); })));
  if (made.show.kind === "painted") box.append(one("Paint on them", () => { try { sessionStorage.setItem("comet-painted-guest", made.show.text); } catch { return say("This browser does not let the page hand it over. Save the recipe, and open it on the page Painted people.", "bad"); } location.href = "./painted.html"; }));
  box.append(one("Recipe", () => save(`${JSON.stringify(now.recipe, null, 1)}\n`, "recipe.json")));
}
const text = (id, words) => { byId(id).textContent = words; byId(id).hidden = !words; };
/** The things of a game: one tap shows one of them alone. */
function drawParts() {
  const box = byId("parts"), { parts } = made.show; box.hidden = !parts; if (!parts) return;
  const one = (name, show, on) => { const b = make("button", { type: "button", className: "btn", textContent: name }); b.setAttribute("aria-pressed", on); b.addEventListener("click", () => { for (const o of box.children) o.setAttribute("aria-pressed", o === b); showMade(show); }); return b; };
  box.replaceChildren(one("All of it", made.show, true), ...parts.map((p) => one(p.name, p.show, false)), ...(now.recipe.missing ?? []).map((m) => make("span", { className: "btn missing", title: m.why, textContent: `${m.name}: missing` })));
}
async function draw() {
  shown = made; choose(null);
  await showMade(made.show); drawParts();
  const wrong = wrongLines(made.lines), green = made.lines.filter((l) => l.ok).length, open = made.lines.length - green - wrong.length;
  drawPlan(); drawFiles(); byId("mend").hidden = !wrong.length;
  byId("why").textContent = `${toolOf(now.id).name}${now.why ? `: ${now.why}` : ""}`;
  byId("size").textContent = `${made.size}${made.triangles ? `, ${made.triangles.toLocaleString("en")} triangles` : ""}`;
  text("notes", made.show.kind === "game" ? made.warnings.slice(0, 6).join("\n").slice(0, 700) : "");
  text("opinion", now.opinion ? `The AI's opinion, not measured: ${now.opinion}` : "");
  text("changed", sayChanges(now.changed ?? [], now.id === "pack"));
  byId("cost").textContent = now.cost ? `This cost ${money(now.cost)}. This tab so far: ${money(ai.spent)}.` : "This cost nothing.";
  byId("code").value = now.code ?? JSON.stringify(now.recipe, null, 1);
  byId("more").textContent = `Plan ${green}/${made.lines.length}, files`;
  const count = `${green} of ${made.lines.length} lines right${open ? `, ${open} not measured` : ""}`;
  say(now.done && !wrong.length ? `Finished: ${count}.${made.show.kind === "sound" ? " Code measured it, nobody listened yet: press play." : ""}` : wrong.length ? `Not finished: ${count}. Wrong: ${wrong.map(sayLine).join("; ")}.` : `Not finished: the AI says it is not good yet. ${now.opinion ?? ""}`, now.done && !wrong.length ? "good" : "bad");
  buttons();
}
function drawList() {
  if (!list.all.length) return;
  byId("versions").replaceChildren(...list.all.map((v) => { const b = make("button", { type: "button" }, make("img", { src: v.thumb, alt: "" }), make("span", { textContent: v.title }), ...(v.done ? [] : [make("span", { className: "wrong", textContent: "not finished" })])); b.setAttribute("aria-current", v.n === now?.n); b.addEventListener("click", () => job(async () => { say("Going back..."); await open(v); byId("more").getAttribute("aria-expanded") === "true" && more(false); })); return b; }));
}
async function open(version) { const got = await makeAndMeasure(version.id, version.recipe, version.plan); if (got.problem) throw new Error(got.problem); now = version; made = got; await draw(); drawList(); }
/** A newly made thing goes to the top of the list and on the stage. */
async function keep(version, got) { made = got; now = list.add({ ...version, title: String(version.title || [version.recipe.name, version.recipe.of, version.recipe.who, version.recipe.scene].find((n) => typeof n === "string" && n) || version.recipe.kind).replaceAll("_", " ").slice(0, 40), thumb: await thumbOf(got.show) }); drawList(); await draw(); if (now.done && !wrongLines(made.lines).length) comet.done(); else comet.stop(); } // 100 is only for what is finished

// ---- by words ----
const STEPS = { pick: () => "Choosing the way...", list: (s) => `Making ${s.things.length} things: ${s.things.join(", ")}.`, thing: (s) => `${s.number} of ${s.of}: ${s.name}...`, ready: (s) => (s.why ? `${s.name} did not work: ${s.why.slice(0, 200)} The others go on.` : `${s.name} is ready.`),
  write: (s) => `${toolOf(s.id).name}. ${s.why}\nWriting the plan and the recipe...`, make: (s) => `Building, try ${s.try} of 3...`, look: () => "The AI looks at it from four sides..." };
/** Waits until the page has drawn what it says now; a hidden page does not draw, so it never waits long. */
const drawn = () => new Promise((go) => { setTimeout(go, 120); requestAnimationFrame(() => setTimeout(go, 20)); });
function tell(step) {
  // Several things: each has its own piece of the way, and is seen as soon as it is ready.
  if (step.at === "thing") comet.part(step.number, step.of); else if (step.id === "pack" && step.at === "make") comet.part();
  if (["list", "thing", "ready"].includes(step.at)) { if (step.made) { made = step.made; showMade(made.show); drawPlan(); } say(STEPS[step.at](step)); return drawn(); }
  comet.step(step.at);
  if (step.at === "measured") { made = step.made; showMade(made.show); drawPlan(); const wrong = wrongLines(made.lines).length; say(wrong ? `Measured: ${wrong} of ${made.lines.length} lines wrong.` : "Measured: every line right."); return drawn(); }
  say(`${typeof step.of === "string" ? `${step.of}: ` : ""}${STEPS[step.at](step)}`); return drawn();
}
const ask = (order) => { if (stopped.signal.aborted) throw stopped.signal.reason; return ai.ask({ ...order, signal: stopped.signal }); };
async function byAI(idea) {
  const old = changing(); fly("pick");
  const got = await create(idea, { ask, now: old && { ...old, facts: made?.facts }, only, tell, look: (one) => (stopped.signal.aborted ? null : picturesFor(one.show)), pictures: picture ? [picture] : [] });
  if (got.stop) return away(got);
  await keep({ id: got.id, idea, title: old?.title, recipe: got.recipe, plan: got.plan, why: got.why || old?.why, cost: got.cost, opinion: got.opinion, asked: got.asked, done: got.done, changed: got.changed }, got.made);
  byId("idea").value = ""; usePicture(null);
}
function away({ stop, sentence, page, picture: byPicture, cost }) {
  // What was there before stays as it was, and is not the answer to this sentence.
  putBack();
  if (now) { byId("cost").textContent = `This tab so far: ${money(ai.spent)}.`; }
  say([stop, sentence, now ? "What you see is still the one from before." : "", byPicture ? "Another way: make or take a picture of it and use Photo to 3D, or the 3D tools on your own computer." : "", cost ? `Asking cost ${money(cost)}.` : ""].filter(Boolean).join("\n"), "bad");
  const to = page ?? (byPicture ? "photo3d.html" : null);
  if (to) byId("status").append(" ", make("a", { href: `./${to}`, textContent: "Open that page" }));
  if (sentence) { const copy = make("button", { type: "button", className: "btn", textContent: "Copy the sentence" }); copy.addEventListener("click", () => navigator.clipboard.writeText(sentence).then(() => { copy.textContent = "Copied"; }, () => {})); byId("status").append(" ", copy); }
  buttons();
}
async function byCopy(idea) {
  const old = changing(), id = old?.id ?? only ?? guess(idea), no = elsewhere(id, idea);
  if (no) return away(no);
  const words = await textToCopy(idea, { id, now: old });
  byId("paste").hidden = false; byId("paste").dataset.tool = id; byId("paste").dataset.idea = idea;
  try { await navigator.clipboard.writeText(words); say(`Copied, as a ${toolOf(id).name.toLowerCase()}. Paste it into your AI app, then bring its answer back here. Wrong kind? Tap a small button and copy again.`); byId("answer").focus(); } catch { byId("answer").value = words; byId("answer").select(); say("Copy the words in the box below into your AI app, then put its answer in the same box."); }
}
byId("box").addEventListener("submit", (event) => {
  event.preventDefault();
  const idea = byId("idea").value.trim();
  if (!idea) { say("First say what you want.", "bad"); byId("idea").focus(); return; }
  if (picture && !ai.hasKey()) { say("A picture needs your key, or the page Photo to 3D, which works without an AI.", "bad"); byId("status").append(" ", make("a", { href: "./photo3d.html", textContent: "Open Photo to 3D" })); return; }
  job(() => (ai.hasKey() ? byAI(idea) : byCopy(idea)));
});
byId("idea").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); byId("box").requestSubmit(); } });
byId("build").addEventListener("click", () => job(async () => {
  const got = parseAIAnswer(byId("answer").value), { tool, idea } = byId("paste").dataset;
  if (!got.ok) throw new Error(got.reason === "instruction" ? got.message : "I could not read that. Paste the whole answer of your AI.");
  if (got.recipe.cannot) return away({ stop: String(got.recipe.cannot), picture: true });
  await own(got.recipe.recipe ?? got.recipe, { plan: got.recipe.plan, idea, id: tool }); byId("paste").hidden = true; byId("answer").value = ""; byId("idea").value = "";
}));
byId("mend").addEventListener("click", () => job(() => { const idea = `Make it fit the plan again. Wrong now: ${wrongLines(made.lines).map(sayLine).join("; ")}`; return ai.hasKey() ? byAI(idea) : byCopy(idea); }));
byId("stop").addEventListener("click", () => { stopped.abort(new Error("Stopped.")); say("Stopping..."); });

// ---- by code ----
async function own(recipe, { plan, idea, id = toolOfRecipe(recipe), code } = {}) {
  const same = now?.id === id, lines = plan ?? (same ? now.plan : []);
  fly("build", code ? "Comet is building your code" : undefined); say("Building..."); await drawn();
  const got = await makeAndMeasure(id, recipe, lines);
  if (got.sentence) return away({ stop: got.problem, sentence: got.sentence, page: got.page });
  if (got.problem) throw new Error(got.problem);
  await keep({ id, idea, asked: idea ? [...(same ? now.asked ?? [] : []), idea] : same ? now.asked : undefined, title: same ? now.title : undefined, recipe, plan: got.plan, why: code ? "made by your code" : same ? now.why : "", done: !wrongLines(got.lines).length, code, changed: same ? changes(now.recipe, recipe) : [] }, got);
}
/** A hero and a hero in a move have the same recipe: it stays what it was. */
const kindOf = (recipe) => { const id = toolOfRecipe(recipe); return id === "hero" && now?.id === "moves" ? "moves" : id; };
byId("run").addEventListener("click", () => job(async () => {
  const code = byId("code").value;
  if (!isCode(code)) { let recipe; try { recipe = JSON.parse(code); } catch (err) { throw new Error(`The recipe has a slip: ${err.message}`); } return own(recipe, { id: kindOf(recipe) }); }
  say("Running your code, shut in, for at most 20 seconds...");
  const got = await runClosed(code);
  if (got.problem) throw new Error(got.problem);
  return own(got.recipe, { code, id: kindOf(got.recipe) });
}));

// ---- the small things ----
function tab(name) { for (const [t, panel] of [["prompt", "words"], ["code", "code"]]) { byId(`tab-${t}`).setAttribute("aria-selected", t === name); byId(`by-${panel}`).hidden = t !== name; } }
byId("tab-prompt").addEventListener("click", () => tab("prompt")); byId("tab-code").addEventListener("click", () => tab("code"));
function more(on) { byId("more").setAttribute("aria-expanded", on); document.querySelector("main").classList.toggle("more", on); if (on) byId("right").scrollIntoView({ block: "nearest" }); }
byId("more").addEventListener("click", () => more(byId("more").getAttribute("aria-expanded") !== "true"));
byId("fresh").addEventListener("click", () => { now = made = shown = null; choose(null); showIdeas(); byId("lines").replaceChildren(); for (const id of ["size", "cost"]) byId(id).textContent = ""; text("opinion", ""); text("changed", ""); text("notes", ""); byId("parts").hidden = true; byId("mend").hidden = true; byId("files").replaceChildren(make("p", { className: "quiet", textContent: "Nothing to download yet." })); byId("why").textContent = "It appears here, and each line turns green or red when it is measured."; byId("more").textContent = "Plan and files"; byId("code").value = ""; say("Type a new idea."); drawList(); buttons(); byId("idea").focus(); });
function choose(id) { only = id; for (const b of byId("shortcuts").children) b.setAttribute("aria-pressed", b.dataset.tool === id); }
byId("shortcuts").append(...SHORTCUTS.map((name) => { const tool = TOOLS.find((t) => t.shortcut === name), b = make("button", { type: "button", className: "btn", textContent: name, title: tool.for }); b.dataset.tool = tool.id; b.setAttribute("aria-pressed", false); b.addEventListener("click", () => { choose(only === tool.id ? null : tool.id); buttons(); if (only) say(`${tool.name}: ${tool.for}. Like "${tool.examples[0]}".`); }); return b; }));
byId("examples").append(...EXAMPLES.map((one) => { const b = make("button", { type: "button", title: one.idea }, make("img", { src: `./assets/create/${one.id}.jpg`, alt: "", width: 160, height: 160 }), make("span", { textContent: one.title })); b.dataset.example = one.id; b.addEventListener("click", () => job(async () => { fly("build"); say(`Making: ${one.idea}`); await drawn(); const recipe = await one.recipe(), got = await makeAndMeasure(one.tool, recipe, one.plan); if (got.problem) throw new Error(got.problem); await keep({ id: one.tool, idea: one.idea, asked: [one.idea], title: one.title, recipe, plan: got.plan, why: "a ready idea", done: !wrongLines(got.lines).length }, got); })); return b; }));
byId("moves").addEventListener("click", ({ target }) => { if (!target.dataset.move) return; playMove(target.dataset.move); for (const b of byId("moves").children) b.setAttribute("aria-pressed", b === target); });
byId("ai-model").append(...MODELS.map(([value, textContent]) => make("option", { value, textContent })));
byId("ai-model").addEventListener("change", (e) => ai.setModel(e.target.value));
byId("limit").addEventListener("change", (e) => { if (e.target.value !== "") ai.setLimit(Number(e.target.value)); e.target.value = ai.limit; buttons(); });
byId("key").addEventListener("change", (e) => { ai.setKey(e.target.value); buttons(); if (ai.hasKey()) { byId("paste").hidden = true; byId("ai").open = false; say("The key is in this tab only. Type an idea."); } });
byId("forget").addEventListener("click", () => { ai.forget(); byId("key").value = ""; buttons(); say("The key is forgotten."); });
function usePicture(url, name = "") { picture = url; if (!url) byId("picture").value = ""; text("picture-name", url ? `${name} goes with your idea to the AI.` : ""); }
byId("picture").addEventListener("change", async ({ target: { files: [file] } }) => {
  if (!file) return usePicture(null);
  try { const bitmap = await createImageBitmap(file), k = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height)), c = make("canvas", { width: Math.round(bitmap.width * k), height: Math.round(bitmap.height * k) }); const d = c.getContext("2d"); d.fillStyle = "#fff"; d.fillRect(0, 0, c.width, c.height); d.drawImage(bitmap, 0, 0, c.width, c.height); usePicture(c.toDataURL("image/jpeg", 0.85), file.name); } catch { usePicture(null); say("This picture could not be opened.", "bad"); }
});
drawList(); buttons();
window.__createReady = true; window.__game = gameNow;
