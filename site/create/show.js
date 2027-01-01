// Shows what was made, each kind on its own stage, and takes its pictures: one small for the list, one with several sides for the AI.
import { drawWave } from "./wave.js";

const byId = (id) => document.getElementById(id), STAGES = ["ideas", "model", "person", "pixels", "sound", "moves"];
const SIDES = [0.45, 0.45 + Math.PI / 2, 0.45 + Math.PI, 0.45 + Math.PI * 1.5], GROUND = "#dfe3da";
let model = null, person = null, turning = 0, heard = "";
const views = () => import("../things-view.js"), people = () => import("../library-view.js");
const only = (...ids) => { for (const id of STAGES) byId(id).hidden = !ids.includes(id); };
const sheetCanvas = ({ rgba, width, height }) => { const c = Object.assign(document.createElement("canvas"), { width, height }); c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0); return c; };
/** A GLB as bytes may lie inside a bigger buffer; the viewer reads from the start of one. */
const whole = (bytes) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);

export function showIdeas() { cancelAnimationFrame(turning); only("ideas"); }
function playPixels(show) {
  const canvas = byId("pixels"), sheet = sheetCanvas(show), { cell: [w, h], rows } = show.meta, calm = matchMedia("(prefers-reduced-motion: reduce)").matches, draw = canvas.getContext("2d");
  Object.assign(canvas, { width: w, height: h });
  const begin = performance.now(), step = (now) => { const row = Math.floor((now - begin) / 2400) % rows.length, { frames, fps = 8 } = rows[row], f = calm ? 0 : Math.floor(((now - begin) / 1000) * fps) % frames; draw.clearRect(0, 0, w, h); draw.drawImage(sheet, f * w, row * h, w, h, 0, 0, w, h); if (!calm && (frames > 1 || rows.length > 1)) turning = requestAnimationFrame(step); };
  step(begin);
}
export async function showMade(show) {
  cancelAnimationFrame(turning);
  if (show.kind === "model") { only("model"); model ||= (await views()).createView(byId("model")); model(whole(show.glb)); }
  if (show.kind === "person") { only("person", "moves"); person ||= (await people()).createView(byId("person")); person.show(show.made); }
  if (show.kind === "pixel") { only("pixels"); playPixels(show); }
  if (show.kind === "sound") { only("sound"); if (heard) URL.revokeObjectURL(heard); heard = URL.createObjectURL(new Blob([show.wav], { type: "audio/wav" })); byId("audio").src = heard; drawWave(byId("wave"), show.L); }
}
export const playMove = (name) => person?.play(name);

const image = (src) => new Promise((good, bad) => { const i = new Image(); i.onload = () => good(i); i.onerror = bad; i.src = src; });
/** `yaws` beside each other on one picture, as a JPEG address. */
async function sides(show, yaws, size) {
  const sheet = Object.assign(document.createElement("canvas"), { width: size * yaws.length, height: size }), draw = sheet.getContext("2d");
  draw.fillStyle = GROUND; draw.fillRect(0, 0, sheet.width, size);
  for (const [i, yaw] of yaws.entries()) {
    if (show.kind === "model") draw.drawImage((await views()).pictureOf(whole(show.glb), { width: size, height: size, yaw }), i * size, 0);
    if (show.kind === "person") draw.drawImage(await image((await people()).pictureOf(show.made, { width: size, height: size, yaw })), i * size, 0);
  }
  return sheet.toDataURL("image/jpeg", 0.85);
}
function flat(show, size, wide = false) {
  const c = Object.assign(document.createElement("canvas"), { width: size, height: size }), draw = c.getContext("2d");
  draw.fillStyle = GROUND; draw.fillRect(0, 0, size, size); draw.imageSmoothingEnabled = false;
  if (show.kind === "sound") drawWave(c, show.L);
  else if (wide) { const { cell: [w, h], rows } = show.meta, n = Math.min(8, rows[0].frames), k = Math.max(1, Math.floor(size / 2 / Math.max(w, h))); Object.assign(c, { width: (w * k + 8) * n, height: h * k + 8 }); draw.fillStyle = GROUND; draw.fillRect(0, 0, c.width, c.height); draw.imageSmoothingEnabled = false; const sheet = sheetCanvas(show); for (let i = 0; i < n; i += 1) draw.drawImage(sheet, i * w, 0, w, h, i * (w * k + 8) + 4, 4, w * k, h * k); }
  else { const { cell: [w, h] } = show.meta, k = Math.max(1, Math.floor((size * 0.86) / Math.max(w, h))); draw.drawImage(sheetCanvas(show), 0, 0, w, h, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k); }
  return c.toDataURL("image/jpeg", 0.85);
}
/** The small picture for the list and the examples. */
export const thumbOf = (show, size = 160) => (show.kind === "model" || show.kind === "person" ? sides(show, [0.45], size) : flat(show, size));
/** What the AI looks at. A sound can not be looked at. */
export async function picturesFor(show) {
  if (show.kind === "sound") return [];
  return [show.kind === "pixel" ? flat(show, 512, show.meta.rows[0].frames > 1) : await sides(show, SIDES, 384)];
}
