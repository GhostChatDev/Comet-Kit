// site/sprite-studio.html: our pixel characters, playing every move in eight directions, walked about, dressed in other colours and
// saved for a game. The sheets come from tools/sprites/make.py. Everything runs on the person's own device.
import { kitUrl } from "./kit-paths.js";
import { dressedTable, namesOf } from "./sprite-colours.js";
import { spread, thingsOf, wearsInWords } from "./create/cast-wears.js";
import { readIndexed } from "./create/indexed.js";
import { packOf } from "./sprite-pack.js";
import { aiBox, notes } from "./ai-box.js";
import { spriteGuide, readSprite } from "./ai-guides.js";

const FROM = "./pixel/people/sprites-new/", byId = (id) => document.getElementById(id), make = (tag, how) => Object.assign(document.createElement(tag), how);
const MOVES = { idle: "Stand", walk: "Walk", run: "Run", strike: "Strike", action: "Job", jump: "Jump", cheer: "Cheer", hurt: "Hurt", fall: "Fall" }, GOES_ON = ["idle", "walk", "run", "cheer", "action"];
const WAYS = [["up_left", "↖"], ["up", "↑"], ["up_right", "↗"], ["left", "←"], null, ["right", "→"], ["down_left", "↙"], ["down", "↓"], ["down_right", "↘"]], ROUND = ["right", "down_right", "down", "down_left", "left", "up_left", "up", "up_right"];
const view = byId("view"), draw = view.getContext("2d"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const now = { name: "", sheets: {}, wanted: {}, clip: "idle", way: "down", at: 0, time: 0, x: 0, y: 0, still: calm, busy: false, turn: 0 }, keys = new Set();
let drag = null, last = 0, redress = 0;

const say = (text, bad = false) => { byId("status").textContent = text; byId("status").className = bad ? "error" : ""; };
const title = (name) => name[0].toUpperCase() + name.slice(1);

async function sheetOf(file) {
  const [json, png] = await Promise.all([".json", ".png"].map(async (end) => { const r = await fetch(await kitUrl(`${FROM}${file}${end}`)); if (!r.ok) throw new Error(`${file}${end} is missing`); return end === ".json" ? r.json() : readIndexed(new Uint8Array(await r.arrayBuffer())); }));
  const sheet = { json, plain: png, image: png, canvas: make("canvas", { width: png.width, height: png.height }) }; sheet.ctx = sheet.canvas.getContext("2d"); paint(sheet); return sheet;
}
const paint = ({ ctx, image }) => ctx.putImageData(new ImageData(image.rgba(), image.width, image.height), 0, 0);
const rowOf = (clip, way) => { for (const sheet of Object.values(now.sheets)) { const row = sheet.json.rows.find((r) => r.clip === clip && r.view === way); if (row) return { sheet, row }; } return null; };

function press(box, value) { for (const b of byId(box).querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.value === value)); }
function move(clip) { if (now.clip !== clip) { now.clip = clip; now.time = 0; press("moves", clip); } }
function face(way) { now.way = way; press("ways", way); }

/** The dots stay; each sheet gets a new colour list. */
function wear() { for (const sheet of Object.values(now.sheets)) { sheet.image = sheet.plain.withTable(dressedTable(sheet.json.parts || [], spread(now.name, now.wanted), sheet.plain.table)); paint(sheet); } }
/** First the things, as one says them: hood, apron, boots. Below, every colour and every place of it by its own name. */
function showColours() {
  const names = namesOf(now.sheets.base.json.parts || []), things = thingsOf(now.name), said = (n) => title(n.replace(/([a-z])([A-Z\d])/g, "$1 $2").replace(".", ", ").toLowerCase());
  const one = (name, colour) => {
    const input = make("input", { type: "color", value: now.wanted[name] || colour }); input.dataset.colour = name;
    input.addEventListener("input", () => { delete now.wanted[name]; now.wanted[name] = input.value; clearTimeout(redress); redress = setTimeout(wear, 60); });
    const label = make("label"); label.append(input, said(name)); return label;
  };
  const clear = new Map([...things].filter(([, [n]], i, all) => names.has(n) && all.findIndex(([, l]) => l.join() === things.get(all[i][0]).join()) === i));
  byId("colours").replaceChildren(...[...clear].map(([name, [n]]) => one(name, names.get(n)))); byId("places").replaceChildren(...[...names].map(([name, colour]) => one(name, colour)));
}
async function pick({ name, more }) {
  const turn = ++now.turn; press("cast", name); say(`Loading ${title(name)}...`);
  for (const id of ["pack", "png", "json"]) byId(id).disabled = true;
  try {
    const base = await sheetOf(name); if (turn !== now.turn) return;
    Object.assign(now, { name, sheets: { base }, wanted: {}, time: 0, x: 0, y: 0, busy: false }); if (!rowOf(now.clip, now.way)) now.clip = "idle";
    byId("who").textContent = title(name); showMoves(); showColours();
    if (more) { const two = await sheetOf(`${name}_more`); if (turn !== now.turn) return; now.sheets.more = two; if (Object.keys(now.wanted).length) wear(); showMoves(); }
    for (const id of ["pack", "png", "json"]) byId(id).disabled = false;
    const rows = Object.values(now.sheets).flatMap((s) => s.json.rows); say(`${new Set(rows.map((r) => r.clip)).size} moves, 8 directions, ${rows.reduce((s, r) => s + r.frames, 0)} pictures`);
  } catch (e) { if (turn === now.turn) say(`${title(name)} did not load: ${e.message}`, true); }
}
function showMoves() {
  byId("moves").replaceChildren(...Object.entries(MOVES).filter(([clip]) => rowOf(clip, "down")).map(([clip, text]) => { const b = make("button", { type: "button", textContent: text }); b.dataset.value = clip; b.addEventListener("click", (e) => { now.busy = false; now.clip = ""; move(clip); if (e.detail) view.focus({ preventScroll: true }); }); return b; }));
  press("moves", now.clip);
}

/** Keys and dragging steer; letting go stands still. */
function steer(seconds) {
  const on = (...names) => names.some((k) => keys.has(k)), dx = drag ? drag.x : on("ArrowRight", "KeyD") - on("ArrowLeft", "KeyA"), dy = drag ? drag.y : on("ArrowDown", "KeyS") - on("ArrowUp", "KeyW"), far = Math.hypot(dx, dy);
  if (now.busy) return;
  if (far > (drag ? 14 : 0)) {
    const fast = (drag ? far > 90 : on("ShiftLeft", "ShiftRight")) && rowOf("run", now.way);
    face(ROUND[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8]); move(fast ? "run" : "walk"); now.walks = true;
    const speed = paceOf(fast ? "run" : "walk") * Number(byId("speed").value) * seconds; now.x += (dx / far) * speed; now.y += (dy / far) * speed * 0.7;
  } else if (now.walks) { now.walks = false; move("idle"); }
}
// Each picture stands as many steps of 1/60 s as its row says.
const longOf = (row) => (row.ticks ? row.ticks.reduce((s, n) => s + n, 0) / 60 : row.frames / row.fps);
const pictureAt = (row, seconds) => { if (!row.ticks) return Math.min(row.frames - 1, Math.floor(seconds * row.fps)); let left = seconds * 60 + 1e-6, i = 0; while (i < row.frames - 1 && left >= row.ticks[i]) left -= row.ticks[i++]; return i; };
const startOf = (row, i) => (row.ticks ? row.ticks.slice(0, i).reduce((s, n) => s + n, 0) / 60 : i / row.fps);
/** How fast he goes when his feet do not slide, px a second. */
const paceOf = (clip) => { const row = rowOf(clip, now.way)?.row; return row?.stride ? row.stride / longOf(row) : clip === "run" ? 260 : 105; };
function show(time) {
  const seconds = Math.min(0.1, (time - last) / 1000); last = time; requestAnimationFrame(show);
  if (!now.sheets.base) return;
  steer(seconds);
  const found = rowOf(now.clip, now.way); if (!found) return;
  const { sheet, row } = found, [w, h] = sheet.json.cell, [px, py] = sheet.json.pivot;
  if (!now.still || now.walks || now.busy) now.time += seconds * Number(byId("speed").value);
  const once = !GOES_ON.includes(now.clip), long = longOf(row);
  if (now.busy && now.time >= long) { now.busy = false; move("idle"); return; }
  const i = pictureAt(row, once && !now.busy ? now.time % (long + 0.6) : now.time % long);
  const dpr = window.devicePixelRatio || 1, wide = Math.round(view.clientWidth * dpr), high = Math.round(view.clientHeight * dpr); if (view.width !== wide || view.height !== high) Object.assign(view, { width: wide, height: high });
  const zoom = Math.max(1, Math.round((Number(byId("size").value) * dpr) / (window.innerWidth < 700 ? 1.5 : 1))), W = wide / zoom, H = high / zoom;
  now.x = ((now.x + W / 2 + 40) % (W + 80) + W + 80) % (W + 80) - W / 2 - 40; now.y = Math.max(-H * 0.3, Math.min(H * 0.1, now.y));
  const x = Math.round(W / 2 + now.x), y = Math.round(H * 0.86 + now.y);
  draw.imageSmoothingEnabled = false; draw.setTransform(zoom, 0, 0, zoom, 0, 0);
  ground(W, H); draw.fillStyle = "#1b2f2a66"; for (const [a, b] of [[31, 2], [27, 5], [18, 7]]) draw.fillRect(x - a, y - b, a * 2, b * 2);
  draw.drawImage(sheet.canvas, i * w, row.y, w, h, x - px, y - py, w, h);
}
/** A quiet field of our own: far hills, grass, a path. */
function ground(W, H) {
  const line = Math.round(H * 0.44); draw.fillStyle = "#9fc3c4"; draw.fillRect(0, 0, W, line);
  for (const [colour, up, long, late] of [["#83aba4", 26, 97, 0], ["#6b9383", 14, 61, 2]]) { draw.fillStyle = colour; for (let x = 0; x < W; x += 2) { const y = Math.round(up * (0.6 + 0.4 * Math.sin(x / long + late) + 0.25 * Math.sin(x / (long / 3)))); draw.fillRect(x, line - y, 2, y); } }
  draw.fillStyle = "#6f9560"; draw.fillRect(0, line, W, H - line); draw.fillStyle = "#64895a"; draw.fillRect(0, Math.round(H * 0.7), W, H);
  draw.fillStyle = "#7fa46b"; for (let n = 0; n < W * 0.5; n += 1) { const x = (n * 73) % W, y = line + ((n * 191) % Math.max(1, H - line)); draw.fillRect(Math.round(x), Math.round(y), 1, 2); }
}

const save = (blob, name) => { const link = make("a", { href: URL.createObjectURL(blob), download: name }); link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 5000); };
const dressed = (sheet) => JSON.stringify(sheet.json);
const file = (part) => (part === "base" ? now.name : `${now.name}_${part}`);
async function busy(id, work) { byId(id).disabled = true; clearTimeout(redress); wear(); try { await work(); } catch (e) { say(e.message, true); } byId(id).disabled = false; }
byId("png").addEventListener("click", () => busy("png", async () => { for (const [part, s] of Object.entries(now.sheets)) save(new Blob([s.image.bytes()], { type: "image/png" }), `${file(part)}.png`); say("The sheets are in your downloads."); }));
byId("json").addEventListener("click", () => busy("json", async () => { for (const [part, s] of Object.entries(now.sheets)) save(new Blob([dressed(s)], { type: "application/json" }), `${file(part)}.json`); say("The sheet data is in your downloads."); }));
byId("pack").addEventListener("click", () => busy("pack", async () => {
  say("Packing..."); let player = null;
  const inKit = location.pathname.includes("/site/"); // served from the repository, or published
  for (const at of inKit ? ["./sheet_sprite.gd"] : ["./godot/sheet_sprite.gd"]) { const r = await fetch(await kitUrl(at)); if (r.ok) { player = await r.text(); break; } }
  if (!player) throw new Error("The Godot player did not load. Try again.");
  const sheets = {}; for (const [part, s] of Object.entries(now.sheets)) sheets[part] = { png: s.image.bytes(), json: dressed(s) };
  save(new Blob([packOf(now.name, sheets, player)], { type: "application/zip" }), `${now.name}.zip`); say(`${title(now.name)} is packed. Unzip it and open the folder in Godot.`);
}));
byId("plain").addEventListener("click", () => { now.wanted = {}; wear(); showColours(); });
byId("hold").addEventListener("click", (e) => { now.still = !now.still; hold(e.currentTarget); });
const hold = (b) => { b.textContent = now.still ? "Play" : "Pause"; b.setAttribute("aria-pressed", String(now.still)); };
byId("step").addEventListener("click", () => { now.still = true; hold(byId("hold")); const f = rowOf(now.clip, now.way); if (f) { const { row } = f; now.time = startOf(row, (pictureAt(row, now.time % longOf(row)) + 1) % row.frames) + 0.001; } });
addEventListener("keydown", (e) => {
  if (/^(INPUT|BUTTON|A|SUMMARY)$/.test(document.activeElement?.tagName) && !/^Arrow/.test(e.code) || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
  if (/^Arrow|^Space$/.test(e.code)) e.preventDefault(); keys.add(e.code);
  if (e.code === "Space" && !e.repeat && rowOf("strike", now.way)) { now.clip = ""; now.busy = true; move("strike"); }
});
addEventListener("keyup", (e) => keys.delete(e.code)); addEventListener("blur", () => keys.clear());
view.addEventListener("pointerdown", (e) => { view.setPointerCapture(e.pointerId); view.focus({ preventScroll: true }); drag = { from: [e.clientX, e.clientY], x: 0, y: 0 }; });
view.addEventListener("pointermove", (e) => { if (drag) { drag.x = e.clientX - drag.from[0]; drag.y = e.clientY - drag.from[1]; } });
for (const end of ["pointerup", "pointercancel"]) view.addEventListener(end, () => { drag = null; });

/** A small portrait: the head and shoulders of the standing figure. */
async function portrait(name, canvas) {
  const [meta, png] = await Promise.all([fetch(await kitUrl(`${FROM}${name}.json`)).then((r) => r.json()), fetch(await kitUrl(`${FROM}${name}.png`)).then((r) => r.blob())]), [px, py] = meta.pivot, row = meta.rows.find((r) => r.view === "down_left" && r.clip === "idle");
  const bitmap = await createImageBitmap(png, px - 32, row.y + py - 194, 64, 64); canvas.getContext("2d").drawImage(bitmap, 0, 0); bitmap.close();
}
/** New colours from the person's own AI, for anybody in the cast. The colour names of all are read when the box is opened. */
function withAI(people) {
  const parts = new Map(), places = new Map(), learn = async ({ name }) => { const r = await fetch(await kitUrl(`${FROM}${name}.json`)); if (r.ok) { const own = (await r.json()).parts; parts.set(name, Object.fromEntries(own.map((p) => [p.name, p.colour]))); places.set(name, [...namesOf(own).keys()]); } };
  aiBox(byId("ai"), {
    example: "a knight of the night, dark blue and silver", guide: () => spriteGuide(now.name, parts, wearsInWords()),
    async take(answer) {
      await Promise.all(people.filter((p) => !parts.has(p.name)).map(learn));
      const known = (who) => (parts.has(who) ? [...Object.keys(parts.get(who)), ...places.get(who), ...thingsOf(who).keys()] : null), got = readSprite(answer, known); if (got.problem) return got;
      await pick(people.find((p) => p.name === got.who)); now.wanted = got.colours; wear(); showColours();
      return { text: `${title(got.who)} wears ${Object.keys(got.colours).length} new colours, in every move and direction.${notes(got.warnings)}` };
    },
  });
  byId("ai-box").addEventListener("toggle", () => Promise.all(people.filter((p) => !parts.has(p.name)).map(learn)).catch(() => {}));
}
async function start() {
  hold(byId("hold"));
  byId("ways").replaceChildren(...WAYS.map((w) => { if (!w) return make("span"); const b = make("button", { type: "button", textContent: w[1] }); b.dataset.value = w[0]; b.setAttribute("aria-label", w[0].replace("_", " ")); b.addEventListener("click", () => face(w[0])); return b; })); face("down");
  const r = await fetch(await kitUrl(`${FROM}index.json`)); if (!r.ok) throw new Error("the list of characters is missing"); const { people } = await r.json();
  const seen = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) { seen.unobserve(e.target); portrait(e.target.dataset.value, e.target.querySelector("canvas")).catch(() => {}); } }, { rootMargin: "120px" });
  for (const one of people) { const b = make("button", { type: "button" }); b.dataset.value = one.name; b.append(make("canvas", { width: 64, height: 64 }), title(one.name)); b.addEventListener("click", (e) => { pick(one); if (e.detail) view.focus({ preventScroll: true }); }); byId("cast").append(b); seen.observe(b); }
  withAI(people);
  requestAnimationFrame(show); await pick(people.find((p) => `#${p.name}` === location.hash) || people[0]);
}
start().catch((e) => say(`The studio did not load: ${e.message}`, true));
