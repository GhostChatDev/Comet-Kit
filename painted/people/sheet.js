// The pictures of a person for a game: every picture cut to what is painted, and all of them on one sheet with its JSON,
// as sheet_sprite.gd reads it. `high` = how many dots a grown person is high; a child is smaller on the same sheet.
import { GROUND } from "./bones.js";
import { person } from "./person.js";
import { picture } from "./stack.js";
import { framesOf } from "./moves.js";
import { strideOf, STANCE } from "./pose.js";
import { runSpeed } from "./actions.js";
import { lookOf, toPixels } from "./pixels.js";

export const GROWN = 860;                                           // how high a grown person is, in the figure's own units
const MIDDLE = 450, LEFT = 720, RIGHT = 760, UP = 1330, DOWN = 24, SOLE = GROUND + 3;      // the board round the feet, in the figure's own units
export const FEET = [MIDDLE, SOLE];                                  // the place of the pivot, in the figure's own units
// The names our other sheets use, so that one game plays them all.
export const NAMES = { stand: "idle", walk: "walk", run: "run", strike: "strike", hit: "hurt", wave: "wave" };

/** The board in dots: the line under the soles lies on a whole dot, so the feet stay on one line. */
export function boardAt(high) {
  const k = high / GROWN, pivot = [Math.round(LEFT * k), Math.round(UP * k)], W = pivot[0] + Math.ceil(RIGHT * k), H = pivot[1] + Math.ceil(DOWN * k);
  return { k, pivot, W, H, at: [MIDDLE - pivot[0] / k, SOLE - pivot[1] / k, W / k, H / k] };
}

function raw(recipe, clip, t, board, times, big) {
  const c = picture(person(recipe, clip, t), board.W * times, { at: board.at, big }), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; c.width = 0;
  return d;
}

/** The palette of a person: from standing, striking and being hit, where every colour is seen. */
export function lookFor(recipe, high) {
  const board = boardAt(high), r = person(recipe).recipe, blow = framesOf(r, "strike");
  return lookOf([["stand", 0], ["strike", blow.at[blow.hit]], ["hit", framesOf(r, "hit").at[3]]].map(([clip, t]) => ({ rgba: raw(recipe, clip, t, board, 4, 1), W: board.W, H: board.H })));
}

/** Picture `i` of a move, cut to what is painted: { rgba, x, y, w, h }; x and y count from the board's corner. With a look: pixel art. */
export function frame(recipe, clip, i, high, look) {
  const board = boardAt(high), t = framesOf(person(recipe).recipe, clip).at[i], { W, H } = board;
  const all = look ? toPixels(raw(recipe, clip, t, board, 4, 1), W, H, look) : raw(recipe, clip, t, board, 1, 2);
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (all[(y * W + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = y + 1; }
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0), rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) rgba.set(all.subarray(((y0 + y) * W + x0) * 4, ((y0 + y) * W + x0 + w) * 4), y * w * 4);
  return { rgba, x: x0, y: y0, w, h };
}

/** How far a person goes in one round of a move, in the figure's own units; 0 = stays. */
export function strideFor(recipe, clip) {
  const { bones } = person(recipe);
  return clip === "walk" ? strideOf(bones) * 2 / STANCE : clip === "run" ? runSpeed(bones) : 0;
}

/** rows = [{ clip, pictures: [frame ...] }] -> { rgba, width, height, meta }. One cell for all, no larger than needed. */
export function sheetOf(recipe, rows, high, pixel) {
  const board = boardAt(high), { recipe: r } = person(recipe), all = rows.flatMap((row) => row.pictures);
  const x0 = Math.min(...all.map((p) => p.x)) - 1, y0 = Math.min(...all.map((p) => p.y)) - 1, w = Math.max(...all.map((p) => p.x + p.w)) + 1 - x0, h = Math.max(...all.map((p) => p.y + p.h)) + 1 - y0;
  const width = w * Math.max(...rows.map((row) => row.pictures.length)), height = h * rows.length, rgba = new Uint8ClampedArray(width * height * 4);
  const meta = { kind: pixel ? "pixel" : "painted", name: r.who, cell: [w, h], pivot: [board.pivot[0] - x0, board.pivot[1] - y0], tile: false, rows: rows.map(({ clip, pictures }, n) => {
    const { ticks, loop, hit } = framesOf(r, clip), sum = ticks.reduce((a, b) => a + b, 0), stride = Math.round(strideFor(recipe, clip) * board.k * 10) / 10;
    return { view: "right", clip: NAMES[clip], y: n * h, frames: pictures.length, fps: Math.round(pictures.length * 600 / sum) / 10, ticks, loop, ...(stride && { stride }), ...(hit && { hit }) };
  }), recipe };
  rows.forEach(({ pictures }, n) => pictures.forEach((p, i) => { for (let y = 0; y < p.h; y++) rgba.set(p.rgba.subarray(y * p.w * 4, (y + 1) * p.w * 4), ((n * h + p.y - y0 + y) * width + i * w + p.x - x0) * 4); }));
  return { rgba, width, height, meta };
}
