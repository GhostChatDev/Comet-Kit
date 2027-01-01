// Paints beside the page, so that the page stays quick: a worker, or called directly where a browser has no such canvas.
// { id, want: "look", recipe, high } -> { id, look };  { id, want: "frame", recipe, clip, i, high, look } -> { id, rgba, x, y, w, h }
// { id, want: "hand", recipe, at, wide } -> { id, rgba, w, h }: standing, for painting by hand
import { lookFor, frame } from "./sheet.js";
import { handPicture } from "./hand.js";

export const work = ({ want, recipe, clip, i, high, look, at, wide }) => (want === "hand" ? handPicture(recipe, at, wide) : want === "look" ? { look: lookFor(recipe, high) } : frame(recipe, clip, i, high, look));

if (typeof document === "undefined" && typeof self !== "undefined" && typeof OffscreenCanvas !== "undefined") {
  self.onmessage = ({ data }) => {
    try { const done = work(data); self.postMessage({ id: data.id, ...done }, done.rgba ? [done.rgba.buffer] : []); } catch (e) { self.postMessage({ id: data.id, error: String(e?.message || e) }); }
  };
}
