// Three helpers beside the page. The first makes the forms; for the pictures all three work, a part each.
const PARTS = ["head", "wear", "rest"];

export function createEngine({ start = () => new Worker(new URL("./step-worker.js", import.meta.url), { type: "module" }) } = {}) {
  const helpers = PARTS.map(() => null);
  let last = 0;
  function helper(i) {
    if (!helpers[i]) {
      const worker = start(), waiting = new Map();
      const fail = (message) => { for (const { no } of waiting.values()) no(new Error(message)); waiting.clear(); };
      worker.addEventListener("message", ({ data }) => {
        const job = waiting.get(data.id);
        if (!job) return;
        waiting.delete(data.id);
        if (data.error) job.no(new Error(data.error)); else job.yes(data.result);
      });
      worker.addEventListener("error", (e) => { e.preventDefault?.(); helpers[i] = null; fail("This browser could not start the maker. A newer browser can."); });
      helpers[i] = { worker, waiting, fail };
    }
    return helpers[i];
  }
  const run = (i, job, ...args) => new Promise((yes, no) => {
    const { worker, waiting } = helper(i), id = (last += 1);
    waiting.set(id, { yes, no });
    worker.postMessage({ id, job, args });
  });
  return {
    block: (build) => run(0, "makeBlock", build), sculpt: (build) => run(0, "makeSculpt", build), net: (build) => run(0, "makeNet", build),
    /** All parts with their pictures; `told(done)` after each. */
    async texture(build, size, told = () => {}) {
      let done = 0;
      const parts = await Promise.all(PARTS.map((part, i) => run(i, "makeTexture", build, part, size).then((r) => { told(done += 1); return r.meshes; })));
      return { meshes: parts.flat() };
    },
    rig: (build, meshes) => run(0, "makeRig", build, meshes), file: (build, meshes, options) => run(0, "makeFile", build, meshes, options),
    /** Stops work that nobody waits for any more. A helper forgets what it had made. */
    stop() {
      helpers.forEach((h, i) => { if (h?.waiting.size) { h.worker.terminate(); h.fail("stopped"); helpers[i] = null; } });
    },
    busy: () => helpers.some((h) => h?.waiting.size > 0),
  };
}
