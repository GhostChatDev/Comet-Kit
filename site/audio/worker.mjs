// Web Worker: renders sound recipes off the main thread so the page never freezes.
import { render } from "./render.mjs";

self.onmessage = (event) => {
  const { id, recipe } = event.data || {};
  const result = render(recipe);
  if (!result.ok) {
    self.postMessage({ id, ok: false, error: result.error });
    return;
  }
  const message = { id, ok: true, duration: result.duration, frames: result.frames };
  const transfer = [];
  if (result.wav) { message.wav = result.wav; transfer.push(result.wav.buffer); }
  if (result.L && result.R) {
    message.L = result.L; message.R = result.R;
    transfer.push(result.L.buffer, result.R.buffer);
  }
  self.postMessage(message, transfer);
};
