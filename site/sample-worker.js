// Makes the fighters' pictures off the page's own thread, so drawing never waits for them.
import { blendRecipe, poseRecipe } from "./sample-poses.js";
import { heroFromWords } from "./character-words.js";
import { exportRecipe } from "./recipe-export.js";
import { blankPicture, cellSize, dayTint, drawStill, stillSource } from "./lit-still.js";

// Side on, turned a little to the viewer so both arms show. 0 faces the viewer.
const SIDES = {
  hero: { turn: (3 * Math.PI) / 2 + 0.32, near: "r" },
  foe: { turn: Math.PI / 2 - 0.32, near: "l" },
};
const queue = [];
let bases = null, scale = 4, busy = false, spent = 0, made = 0;

/** The part of a picture that has something in it. */
function crop({ data, width, height }) {
  let left = width, right = 0, top = height, bottom = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3]) {
        left = Math.min(left, x); right = Math.max(right, x + 1);
        top = Math.min(top, y); bottom = y + 1;
      }
    }
  }
  const out = new Uint8ClampedArray((right - left) * (bottom - top) * 4);
  for (let y = top; y < bottom; y += 1) out.set(data.subarray((y * width + left) * 4, (y * width + right) * 4), (y - top) * (right - left) * 4);
  return { data: out, width: right - left, height: bottom - top, left, top };
}

function render({ key, side, from, to, q }) {
  const started = performance.now(), { turn, near } = SIDES[side];
  const recipe = q > 0 && q < 1 ? blendRecipe(bases[side], from, to, q, near) : poseRecipe(bases[side], q ? to : from, near);
  const thing = exportRecipe(recipe), cell = cellSize(thing.meta, scale);
  const out = blankPicture(cell.width, cell.height);
  drawStill(out, stillSource(thing), turn, scale, cell.footX, cell.footY, { tint: dayTint(12), shadow: false });
  const cut = crop(out);
  spent += performance.now() - started;
  made += 1;
  postMessage({ key, side, data: cut.data, width: cut.width, height: cut.height, footX: cell.footX - cut.left, footY: cell.footY - cut.top }, [cut.data.buffer]);
}

function work() {
  const job = queue.shift();
  if (job) render(job);
  busy = queue.length > 0;
  if (busy) setTimeout(work, 0); // one at a time, so an urgent one can step in
  else postMessage({ idle: true, each: spent / made, made });
}

onmessage = ({ data }) => {
  if (data.words) {
    bases = { hero: heroFromWords(data.words.hero), foe: heroFromWords(data.words.foe) };
    scale = data.scale;
    return;
  }
  if (data.urgent) queue.unshift(data);
  else queue.push(data);
  if (!busy) { busy = true; setTimeout(work, 0); }
};
