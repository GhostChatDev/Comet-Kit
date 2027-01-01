// Shows what was made, each kind on its own stage, and takes its pictures: one small for the list, one with several sides for the AI.
import { drawWave } from "./wave.js";

const byId = (id) => document.getElementById(id), STAGES = ["model", "person", "pixels", "sound", "moving", "painted", "scenery", "world", "moves"];
const SIDES = [0.45, 0.45 + Math.PI / 2, 0.45 + Math.PI, 0.45 + Math.PI * 1.5], GROUND = "#dfe3da";
let leave = null, model = null, person = null, moving = null, world = null, song = null, playing = null, turning = 0, heard = "";
const views = () => import("../things-view.js"), people = () => import("../library-view.js"), figures = () => import("./moving-view.js"), painters = () => import("./painted-show.js"), turners = () => import("./sheet-show.js"), walkers = () => import("./layers-show.js"), games = () => import("./game-show.js");
const only = (...ids) => { for (const id of STAGES) byId(id).hidden = !ids.includes(id); };
const sheetCanvas = ({ rgba, width, height }) => { const c = Object.assign(document.createElement("canvas"), { width, height }); c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0); return c; };
/** A GLB as bytes may lie inside a bigger buffer; the viewer reads from the start of one. */
const whole = (bytes) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);

export function showIdeas() { cancelAnimationFrame(turning); leave?.(); only(); }
function playPixels(show) {
  const canvas = byId("pixels"), sheet = sheetCanvas(show), { cell: [w, h], rows } = show.meta, calm = matchMedia("(prefers-reduced-motion: reduce)").matches, draw = canvas.getContext("2d");
  Object.assign(canvas, { width: w, height: h });
  const begin = performance.now(), step = (now) => { const row = Math.floor((now - begin) / 2400) % rows.length, { frames, fps = 8 } = rows[row], f = calm ? 0 : Math.floor(((now - begin) / 1000) * fps) % frames; draw.clearRect(0, 0, w, h); draw.drawImage(sheet, f * w, row * h, w, h, 0, 0, w, h); if (!calm && (frames > 1 || rows.length > 1)) turning = requestAnimationFrame(step); };
  step(begin);
}
/** The song of a game: one button for on and off. */
function sing(wav) { if (song) { song.pause(); URL.revokeObjectURL(song.src); song = null; } else if (wav) { song = Object.assign(new Audio(URL.createObjectURL(new Blob([wav], { type: "audio/wav" }))), { loop: true, volume: 0.6 }); song.play().catch(() => {}); } }
export async function showMade(show) {
  cancelAnimationFrame(turning); leave?.(); leave = null; if (song) sing();
  if (show.kind === "model") { only("model"); model ||= (await views()).createView(byId("model")); model(whole(show.glb)); }
  playing = null;
  if (show.moves) drawMoves(show);
  if (show.kind === "person") { only("person", "moves"); person ||= (await people()).createView(byId("person")); person.show(show.made); playing = person.play; if (show.first) playing(show.first); }
  if (show.kind === "moving") { only("moving", "moves"); bringIn(); moving ||= (await figures()).createView(byId("moving")); await moving.show(show.glb, show.first); playing = moving.play; }
  if (show.kind === "painted") { only("painted", "moves"); bringIn(); const { playPainted } = await painters(); playing = (clip) => playPainted(byId("painted"), show, clip); await playing(show.first); }
  if (show.kind === "pixel") { only("pixels"); playPixels(show); }
  if (show.kind === "sheet") { only("pixels", ...(show.moves.length > 1 ? ["moves"] : [])); bringIn(); const { playSheet, stopSheet } = await turners(); leave = stopSheet; playing = playSheet(byId("pixels"), show); }
  if (show.kind === "layers") { only("scenery"); const { playLayers, stopLayers } = await walkers(); leave = stopLayers; playLayers(byId("scenery"), show); }
  if (show.kind === "game") { only("world", ...(show.moves ? ["moves"] : [])); world ||= (await games()).createGame(byId("world")); leave = world.stop; await world.show(show.world); playing = (name) => (name === "song" ? sing(show.song.wav) : world.play(name)); }
  if (show.kind === "sound") { only("sound"); byId("audio").loop = Boolean(show.loop); if (heard) URL.revokeObjectURL(heard); heard = URL.createObjectURL(new Blob([show.wav], { type: "audio/wav" })); byId("audio").src = heard; drawWave(byId("wave"), show.L); }
}
/** One button for every move the thing has; the one that plays is marked. */
function drawMoves({ moves, first = moves[0][0] }) { byId("moves").replaceChildren(...moves.map(([id, label]) => { const b = Object.assign(document.createElement("button"), { type: "button", className: "btn", textContent: label }); b.dataset.move = id; b.setAttribute("aria-pressed", id === first); return b; })); }
/** The marked button is seen, also when the row is longer than the phone is wide. */
function bringIn() { const on = byId("moves").querySelector('[aria-pressed="true"]'); if (on) byId("moves").scrollLeft = Math.max(0, on.offsetLeft - 48); }
export const playMove = (name) => playing?.(name);

const image = (src) => new Promise((good, bad) => { const i = new Image(); i.onload = () => good(i); i.onerror = bad; i.src = src; });
/** `yaws` beside each other on one picture, as a JPEG address. */
async function sides(show, yaws, size) {
  const sheet = Object.assign(document.createElement("canvas"), { width: size * yaws.length, height: size }), draw = sheet.getContext("2d");
  draw.fillStyle = GROUND; draw.fillRect(0, 0, sheet.width, size);
  if (show.kind === "moving") return rows([await figures().then(({ picturesOf }) => picturesOf(show.glb, yaws.map((yaw) => ({ yaw, move: show.first, at: show.first === "idle" ? 0 : 0.4 })), size))], size);
  for (const [i, yaw] of yaws.entries()) {
    if (show.kind === "model") draw.drawImage((await views()).pictureOf(whole(show.glb), { width: size, height: size, yaw }), i * size, 0);
    if (show.kind === "person") draw.drawImage(await image((await people()).pictureOf(show.made, { width: size, height: size, yaw })), i * size, 0);
  }
  return sheet.toDataURL("image/jpeg", 0.85);
}
const rows = (list, size) => { const c = Object.assign(document.createElement("canvas"), { width: size * list[0].length, height: size * list.length }), draw = c.getContext("2d"); draw.fillStyle = GROUND; draw.fillRect(0, 0, c.width, c.height); list.forEach((row, y) => row.forEach((one, x) => draw.drawImage(one, x * size, y * size))); return c.toDataURL("image/jpeg", 0.85); };
/** Four sides as it stands, and below them four moments: two of the walk (or one and the face), two of the move that is shown first. */
async function moments({ glb, first, face }) {
  const own = first === "idle" || first === "walk" ? "strike" : first, wanted = [...SIDES.map((yaw) => ({ yaw })), ...[["walk", 0.1], ["walk", 0.6], [own, 0.35], [own, 0.6]].map(([move, at]) => ({ yaw: 0.8, move, at, zoom: 0.75 }))];
  if (face) wanted[5] = { yaw: 0.25, face };
  const all = await (await figures()).picturesOf(glb, wanted, 384);
  return rows([all.slice(0, 4), all.slice(4)], 384);
}
/** For the tests: where the player of a game is. */
export const gameNow = () => world?.now;
function flat(show, size, wide = false) {
  const c = Object.assign(document.createElement("canvas"), { width: size, height: size }), draw = c.getContext("2d");
  draw.fillStyle = GROUND; draw.fillRect(0, 0, size, size); draw.imageSmoothingEnabled = false;
  if (show.kind === "sound") drawWave(c, show.L);
  else if (wide) { const { cell: [w, h], rows } = show.meta, n = Math.min(8, rows[0].frames), k = Math.max(1, Math.floor(size / 2 / Math.max(w, h))); Object.assign(c, { width: (w * k + 8) * n, height: h * k + 8 }); draw.fillStyle = GROUND; draw.fillRect(0, 0, c.width, c.height); draw.imageSmoothingEnabled = false; const sheet = sheetCanvas(show); for (let i = 0; i < n; i += 1) draw.drawImage(sheet, i * w, 0, w, h, i * (w * k + 8) + 4, 4, w * k, h * k); }
  else { const { cell: [w, h] } = show.meta, k = Math.max(1, Math.floor((size * 0.86) / Math.max(w, h))); draw.drawImage(sheetCanvas(show), 0, 0, w, h, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k); }
  return c.toDataURL("image/jpeg", 0.85);
}
/** The small picture for the list and the examples. */
export const thumbOf = async (show, size = 160) => (show.kind === "game" ? (await games()).gamePicture(show.world, [[0, 4]], size, size).then((c) => c.toDataURL("image/jpeg", 0.85)) : show.kind === "sheet" ? (await turners()).sheetThumb(show, size) : show.kind === "layers" ? (await walkers()).layersPicture(show, [200], size, size) : show.kind === "painted" ? (await painters()).paintedRow(show, [[show.first, show.first === "stand" ? 0 : 0.4]], size) : ["model", "person", "moving"].includes(show.kind) ? sides(show, [0.45], size) : flat(show, size));
/** What the AI looks at. A sound can not be looked at. */
export async function picturesFor(show) {
  if (show.kind === "sound") return [];
  if (show.kind === "game") return [(await (await games()).gamePicture(show.world, [[0, 4], [-7, -1], [7, -1]], 560, 400)).toDataURL("image/jpeg", 0.85)];
  if (show.kind === "layers") return [(await walkers()).layersPicture(show, [0, 700], 960, 540)];
  if (show.kind === "sheet") return [(await turners()).sheetBoard(show)];
  if (show.kind === "moving") return [await moments(show)];
  if (show.kind === "painted") return [await (await painters()).paintedRow(show, [["stand", 0], ["walk", 0.1], [show.first === "stand" ? "strike" : show.first, 0.45], ["wave", 0.5]], 384)];
  // A low poly person is painted by the brush of the library; a move he was asked for is shown beside it, straight from the file.
  if (show.kind === "person" && show.first !== "idle") return [await sides(show, SIDES, 384), rows([await (await figures()).picturesOf(show.glb, [0.25, 0.45, 0.65, 0.95].map((at) => ({ yaw: 0.9, move: show.first, at, zoom: 0.75 })), 256)], 256)];
  return [show.kind === "pixel" ? flat(show, 512, show.meta.rows[0].frames > 1) : await sides(show, SIDES, 384)];
}
