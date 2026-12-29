// The picture of the game sample: a plain gray test room and the two fighters. Canvas only.
import { FOE, MOVES, ROOM } from "./sample-moves.js";
import { phaseOf } from "./sample-rules.js";
import { POSE_NAMES, poseRecipe } from "./sample-poses.js";
import { exportRecipe } from "./recipe-export.js";
import { blankPicture, cellSize, dayTint, drawStill, stillSource } from "./lit-still.js";

export const BODY = 34; // voxels in one hero body height
export const ROOM_WIDE = ROOM.right + ROOM.left; // body heights across the picture
export const FLOOR = 0.84; // where the feet stand, as a part of the picture's height
// Side on, turned a little to the viewer so both arms show. 0 faces the viewer.
const TURN = { 1: (3 * Math.PI) / 2 + 0.32, "-1": Math.PI / 2 - 0.32 };

/** One fighter's pictures, one for each pose, made when first asked for. */
export function fighterPictures(base, facing, scale) {
  const made = new Map();
  // The arm on the viewer's side: the hero's right when facing right, else the left.
  const near = facing > 0 ? "r" : "l";
  const get = (name) => {
    if (!made.has(name)) {
      const thing = exportRecipe(poseRecipe(base, name, near));
      const cell = cellSize(thing.meta, scale);
      const out = blankPicture(cell.width, cell.height);
      drawStill(out, stillSource(thing), TURN[facing], scale, cell.footX, cell.footY, { tint: dayTint(12), shadow: false });
      const canvas = Object.assign(document.createElement("canvas"), { width: out.width, height: out.height });
      canvas.getContext("2d").putImageData(new ImageData(out.data, out.width, out.height), 0, 0);
      made.set(name, { canvas, footX: cell.footX, footY: cell.footY });
    }
    return made.get(name);
  };
  return { get, all: () => POSE_NAMES.forEach(get), colours: [base.palette.main, base.palette.metal, base.palette.cape] };
}

/** Where a spot of the room is on the canvas: x and height in body heights. */
export function onScreen(canvas, x, height = 0) {
  const body = canvas.width / ROOM_WIDE;
  return { x: x * body, y: canvas.height * FLOOR - height * body, body };
}

export function drawRoom(ctx) {
  const { width, height } = ctx.canvas, floor = height * FLOOR;
  ctx.fillStyle = "#a9adb0";
  ctx.fillRect(0, 0, width, floor);
  ctx.fillStyle = "#7f8387";
  ctx.fillRect(0, floor, width, height - floor);
  ctx.fillStyle = "#6b6f73";
  ctx.fillRect(0, floor, width, Math.max(2, height * 0.008));
  const { body } = onScreen(ctx.canvas, 0);
  for (let x = body / 2; x < width; x += body) ctx.fillRect(Math.round(x), floor + height * 0.05, body * 0.2, Math.max(2, height * 0.008));
}

/**
 * Where a beaten fighter lies, turned about its feet: the feet move toward the other one so the
 * body stays in the picture. facing is 1 or -1. Returns the feet's x in body heights.
 */
export function lyingAt(x, facing) {
  const long = 1.15; // body heights from the feet to the top of any hat
  const feet = x + facing * long / 2;
  return facing > 0 ? Math.max(long, Math.min(ROOM_WIDE, feet)) : Math.max(0, Math.min(ROOM_WIDE - long, feet));
}

/** A fighter at its place. `push` moves and squashes it for a moment (see sample-fx.js). */
export function drawFighter(ctx, picture, x, { down = 0, push = null } = {}) {
  const at = onScreen(ctx.canvas, down ? lyingAt(x, -down) : x, down ? 0.14 : 0);
  ctx.fillStyle = "rgba(0,0,0,.18)";
  ctx.beginPath();
  const floor = onScreen(ctx.canvas, x).y;
  ctx.ellipse(at.x + down * at.body * (down ? 0.55 : 0), floor, at.body * (down ? 0.6 : 0.22), at.body * 0.045, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(at.x + (push?.dx ?? 0) * at.body), at.y);
  if (down) ctx.rotate(down * Math.PI / 2);
  ctx.scale(1 + (push?.squash ?? 0), 1 - (push?.squash ?? 0));
  ctx.drawImage(picture.canvas, -picture.footX, -picture.footY);
  ctx.restore();
}

/** A bar over a fighter's head: how much of `part` (0 to 1) is there. */
function bar(ctx, x, part, colour) {
  const at = onScreen(ctx.canvas, x, 1.32);
  const wide = at.body * 0.6, tall = at.body * 0.08, edge = Math.max(2, at.body * 0.015);
  ctx.fillStyle = "#22282a";
  ctx.fillRect(at.x - wide / 2 - edge, at.y - tall - edge, wide + 2 * edge, tall + 2 * edge);
  ctx.fillStyle = colour;
  ctx.fillRect(at.x - wide / 2, at.y - tall, wide * Math.max(0, Math.min(1, part)), tall);
}

/** While the foe winds up, a yellow bar fills until the swing; while it reels, a green one empties. */
export function drawSigns(ctx, foe) {
  if (phaseOf(foe) === "windup") bar(ctx, foe.x, (foe.t + 1) / MOVES.swing.windup, "#ffd257");
  if (foe.act === "reel") bar(ctx, foe.x, 1 - foe.t / FOE.reel, "#62d4c8");
}
