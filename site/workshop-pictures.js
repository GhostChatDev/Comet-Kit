// The swap choices as pictures: each one worn by this very hero, drawn only once they are on the
// screen, one at a time so the page stays usable, and kept until the page is left.
import { createViewer } from "./three-scene.mjs";
import { dress } from "./looks.js";

const SIZE = 112, KEEP = 200;

export function createPictures({ cad, M, box }) {
  const canvas = Object.assign(document.createElement("canvas"), { width: SIZE, height: SIZE });
  let viewer = null; // made with the first picture: a second graphics context is slow to start
  const kept = new Map(); // drawn recipe -> picture
  let queue = [], waiting = 0, seen = false;

  function draw() {
    const job = seen && queue.shift();
    if (!job) { waiting = 0; return; }
    const { img, drawn, key } = job;
    if (!kept.has(key)) {
      const parts = cad.buildParts(M, drawn);
      viewer ||= createViewer(canvas, { stage: true });
      viewer.setModel(parts, drawn);
      kept.set(key, viewer.capture(SIZE, -0.55, 0.38, 2.1).canvas.toDataURL("image/png"));
      parts.forEach((p) => p.solid.delete());
      if (kept.size > KEEP) kept.delete(kept.keys().next().value);
    }
    img.src = kept.get(key);
    waiting = setTimeout(draw, 30);
  }

  /** Put a picture of `hero` in this look on the button; `first` starts a new row of choices. */
  function add(button, hero, look, first) {
    if (first) queue = [];
    const img = Object.assign(document.createElement("img"), { alt: "", width: 56, height: 56 });
    button.prepend(img);
    const drawn = dress(hero, look), key = JSON.stringify([drawn.parts, drawn.palette, look]);
    if (kept.has(key)) img.src = kept.get(key);
    else queue.push({ img, drawn, key });
    waiting ||= setTimeout(draw, 250);
  }

  new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (seen) waiting ||= setTimeout(draw, 250);
  }, { threshold: 0.5 }).observe(box);

  return { add };
}
