// A figure is a list of pieces, back to front: { name, draw(ctx) }. Each piece starts from its own fixed seed and is
// painted on a canvas of its own, so its strokes stay the same whatever else is drawn, and it can be moved or painted over alone.
import { seed, cv, LAYER } from "./brush.js";
import { byHand } from "./touch.js";

export function pieceSeed(figure, piece) {
  let h = 2166136261;
  for (const ch of `${figure}/${piece}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h | 0;
}

// Every piece (or only the named ones) as [{ name, canvas }], all of the same size. `at` = [x, y, wide, high] in the
// figure's own units. Painted `big` times as large, then made smaller: soft clean edges.
export function layers(figure, wide, { only, at = figure.at, big = 2 } = {}) {
  const [x, y, w, h] = at, k = wide / w, high = Math.round(h * k);
  LAYER.S = Math.min(4, Math.max(2, Math.ceil(k * big)));
  LAYER.soft = Math.min(LAYER.S, Math.max(1, Math.ceil(k * big)));      // a small picture needs no more: forms and ink stay at S, so no gap opens
  LAYER.touch = byHand(figure.recipe?.paint);
  return figure.pieces.filter((p) => !only || only.includes(p.name)).map((piece) => {
    const o = cv(Math.round(wide * big), high * big), c = o.getContext("2d");
    c.scale(k * big, k * big); c.translate(-x, -y);
    LAYER.piece = piece.name; LAYER.count = {}; seed(pieceSeed(figure.name, piece.name)); piece.draw(c);
    const canvas = cv(Math.round(wide), high), d = canvas.getContext("2d");
    d.imageSmoothingQuality = "high"; d.drawImage(o, 0, 0, canvas.width, high); o.width = 0;      // a phone has little room for pictures
    return { name: piece.name, canvas };
  });
}

// The pieces laid over each other: the picture.
export function stackUp(list) {
  const s = cv(list[0].canvas.width, list[0].canvas.height), d = s.getContext("2d");
  for (const { canvas } of list) d.drawImage(canvas, 0, 0);
  return s;
}
export const picture = (figure, wide, options) => stackUp(layers(figure, wide, options));

// The black patch: every painted dot in one colour. Can a stranger still say who it is?
export function blackPatch(canvas, colour = "#0d0a1c") {
  const s = cv(canvas.width, canvas.height), d = s.getContext("2d");
  d.drawImage(canvas, 0, 0); d.globalCompositeOperation = "source-in"; d.fillStyle = colour; d.fillRect(0, 0, s.width, s.height);
  return s;
}
