// Runs the steps beside the page, so the page never stands still.
import * as steps from "./step-make.js";

self.addEventListener("message", async ({ data: { id, job, args } }) => {
  try {
    self.postMessage({ id, result: await steps[job](...args) });
  } catch (err) {
    self.postMessage({ id, error: err?.message || String(err) });
  }
});
self.postMessage({ ready: true });
