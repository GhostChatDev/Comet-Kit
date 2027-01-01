// Paints beside the page, so that the page stays quick: a worker, or called directly where a browser has no such canvas.
// { id, want: "look", recipe, high } -> { id, look };  { id, want: "frame", recipe, clip, i, high, look } -> { id, rgba, x, y, w, h }
import { lookFor, frame } from "./sheet.js";

export const work = ({ want, recipe, clip, i, high, look }) => (want === "look" ? { look: lookFor(recipe, high) } : frame(recipe, clip, i, high, look));

if (typeof document === "undefined" && typeof self !== "undefined" && typeof OffscreenCanvas !== "undefined") {
  self.onmessage = ({ data }) => {
    try { const done = work(data); self.postMessage({ id: data.id, ...done }, done.rgba ? [done.rgba.buffer] : []); } catch (e) { self.postMessage({ id: data.id, error: String(e?.message || e) }); }
  };
}
