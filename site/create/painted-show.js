// Painted people on the create page: their pictures while they move, a still one for the list and the AI, and the sheet for a game.
import { paint } from "../painted-crew.js";
import { stage } from "../painted-stage.js";
import { pngBytes } from "../png.js";
import { kit } from "./kit.js";

const load = (name) => kit(`painted/people/${name}.js`), SHEET = { painted: 256, pixel: 96 }, GROUND = "#c9cfc6";
const [{ framesOf }, { boardAt, strideFor, sheetOf }, { readRecipe }] = await Promise.all(["moves", "sheet", "recipe"].map(load));
const lookOf = async (show, high) => (show.pixel ? (await paint({ want: "look", recipe: show.text, high }, { group: "create" })).look : undefined);
const high = (show) => (show.pixel ? SHEET.pixel : Math.min(640, Math.round(420 * Math.min(2, devicePixelRatio || 1))));
async function pictures(show, clip, size, which) {
  const look = await lookOf(show, size);
  return Promise.all((which ?? framesOf(readRecipe(show.text), clip).ticks.map((_, i) => i)).map((i) => paint({ want: "frame", recipe: show.text, clip, i, high: size, look }, { group: "create" })));
}

let view = null, turn = 0;
/** Plays one move on the canvas; an older wish that is still being painted is forgotten. */
export async function playPainted(canvas, show, clip) {
  const mine = ++turn, size = high(show), list = await pictures(show, clip, size);
  if (mine !== turn) return;
  view ??= stage(canvas);
  view.set({ high: size, pivot: boardAt(size).pivot, ticks: framesOf(readRecipe(show.text), clip).ticks, stride: strideFor(show.text, clip), pixel: show.pixel, pictures: list });
}

/** Some pictures of the moves beside each other, each on the same ground: [[move, picture], ...]. */
export async function paintedRow(show, wanted, size) {
  const at = show.pixel ? SHEET.pixel : Math.round(size * 0.66), { pivot } = boardAt(at), all = await Promise.all(wanted.map(async ([clip, i]) => { const n = framesOf(readRecipe(show.text), clip).ticks.length; return (await pictures(show, clip, at, [Math.round(i * (n - 1))]))[0]; }));
  const canvas = Object.assign(document.createElement("canvas"), { width: size * all.length, height: size }), draw = canvas.getContext("2d"), k = show.pixel ? Math.max(1, Math.floor(size / SHEET.pixel)) : 1;
  draw.fillStyle = GROUND; draw.fillRect(0, 0, canvas.width, size); draw.imageSmoothingEnabled = false;
  all.forEach((p, n) => { const one = Object.assign(document.createElement("canvas"), { width: p.w, height: p.h }); one.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(p.rgba), p.w, p.h), 0, 0); const x = size * (n + 0.5) + Math.max(-size / 2 + 2, Math.min(size / 2 - 2 - p.w * k, (p.x - pivot[0]) * k)); draw.drawImage(one, x, size * 0.96 + (p.y - pivot[1]) * k, p.w * k, p.h * k); });
  return canvas.toDataURL("image/jpeg", 0.85);
}

let kept = null;
/** The sheet with all moves, as sheet_sprite.gd plays it: { png, json }. Painted once for both files. */
export function filesOf(show, name) {
  const key = JSON.stringify([show.text, show.pixel]);
  if (kept?.key !== key) {
    const work = (async () => {
      const size = SHEET[show.pixel ? "pixel" : "painted"], rows = [];
      for (const clip of ["stand", "walk", "run", "strike", "hit", "wave"]) rows.push({ clip, pictures: await pictures(show, clip, size) });
      const { rgba, width, height, meta } = sheetOf(show.text, rows, size, show.pixel === true);
      return { png: await pngBytes({ rgba: new Uint8Array(rgba.buffer), width, height }), json: `${JSON.stringify({ ...meta, name }, null, 1)}\n` };
    })();
    kept = { key, work }; work.catch(() => { kept = null; });
  }
  return kept.work;
}
