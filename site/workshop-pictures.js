// The swap choices as pictures: the part alone, big enough to tell a wizard's head from a robot's, in this very
// hero's colours. Drawn only once they are on the screen, one at a time so the page stays usable, and kept.
import { createViewer } from "./three-scene.mjs";
import { MORE_LOOKS, dress } from "./looks.js";
import { heroOf } from "./cast.js";
import { placeOf } from "./part-swap.js";
import { isEmpty, packBrush } from "./brush-paint.mjs";

const SIZE = 112, KEEP = 200;
const shipped = (id) => MORE_LOOKS.some((l) => l.id === id) && `./assets/heroes/knight-${id}.png`; // the plain knight in the further looks

/** What a choice's picture shows: only the parts of its place. null: there is nothing there ("None"). */
export function onlyPlace(drawn, place) {
  const parts = drawn.parts.filter((p) => placeOf(p.name) === place);
  return parts.length ? { ...drawn, parts } : null;
}

export function createPictures({ cad, M, box }) {
  const canvas = Object.assign(document.createElement("canvas"), { width: SIZE, height: SIZE });
  let viewer = null; // made with the first picture: a second graphics context is slow to start
  const kept = new Map(); // drawn recipe -> picture
  let queue = [], waiting = 0, seen = false;

  function draw() {
    const job = seen && queue.shift();
    if (!job) { waiting = 0; return; }
    const { img, key, turn = [-0.55, 0.3, 1.95, 0] } = job;
    if (!kept.has(key)) {
      const drawn = job.drawn.paint?.dots ? { ...job.drawn, paint: { ...job.drawn.paint, dots: 64 } } : job.drawn; // a small picture wants big dots
      const parts = cad.buildParts(M, drawn);
      viewer ||= createViewer(canvas, { stage: true });
      viewer.setModel(parts, drawn);
      kept.set(key, viewer.capture(SIZE, ...turn).canvas.toDataURL("image/png"));
      parts.forEach((p) => p.solid.delete());
      if (kept.size > KEEP) kept.delete(kept.keys().next().value);
    }
    img.src = kept.get(key);
    waiting = setTimeout(draw, 30);
  }

  /** Put a picture of what `hero` wears at `place` in this look on the button; `first` starts a new row of choices. */
  function add(button, hero, look, first, place) {
    if (first) queue = [];
    const drawn = onlyPlace(dress(hero, look), place);
    if (!drawn) return button.classList.add("bare");
    const img = Object.assign(document.createElement("img"), { alt: "", width: 56, height: 56 });
    button.prepend(img);
    const key = JSON.stringify([drawn.parts, drawn.palette, look, drawn.figure && hero.parts]);
    if (kept.has(key)) img.src = kept.get(key);
    else queue.push({ img, drawn, key, turn: place === "back" ? [Math.PI - 0.55, 0.3, 1.95, 0] : undefined });
    waiting ||= setTimeout(draw, 250);
  }

  /** The whole hero in every look, with its paint, on the look buttons the page already has. */
  function looks(buttons, hero, brush) {
    queue = [];
    const plain = isEmpty(brush) && JSON.stringify(hero.parts) === JSON.stringify(heroOf("knight").parts);
    for (const b of buttons) {
      const img = b.querySelector("img");
      if (plain && shipped(b.dataset.look)) { img.src = shipped(b.dataset.look); continue; } // nothing to draw
      const drawn = dress(hero, b.dataset.look, brush), key = JSON.stringify([drawn.parts, drawn.palette, b.dataset.look, drawn.figure && hero.parts, "whole", brush && packBrush(brush)]);
      if (kept.has(key)) img.src = kept.get(key);
      else queue.push({ img, drawn, key, turn: drawn.figure ? [-0.55, 0.3, 1.5, 0.02] : [-0.55, 0.38, 1.7, 0.02] });
    }
    waiting ||= setTimeout(draw, 250);
  }

  new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (seen) waiting ||= setTimeout(draw, 250);
  }, { rootMargin: "200px 0px" }).observe(box); // a little before it is on the screen, so a row at the edge is never left with old pictures

  return { add, looks };
}
