// The clay look on a hero stage: asks the worker, shows the hero when it is kneaded, and gives its file.

/** `viewer` from three-scene.mjs. One hero at a time: a new one stops the work on the old one. */
export function createClay(viewer) {
  let worker = null, busy = false, count = 0, asked = null, ready = null, given = null; // asked: { id, recipe, told }; given: ends what a page still waits for

  function stop() {
    if (busy) { worker.terminate(); worker = null; busy = false; }
    asked = null;
    ready = null;
    given?.();
    given = null;
  }

  function ask(message, onAnswer) {
    worker ||= new Worker(new URL("./clay-worker.js", import.meta.url), { type: "module" });
    const id = count += 1;
    busy = true;
    worker.onmessage = ({ data }) => { if (data.id === id) onAnswer(data); };
    worker.onerror = (e) => { e.preventDefault?.(); onAnswer({ problem: e.message || "this browser cannot do it" }); };
    worker.postMessage({ id, ...message });
  }

  /** Knead this hero. `told(step)` is called with "quick", then "fine", or with "problem" and why. Ends with true or false. */
  function show(recipe, told = () => {}, brush = null) {
    stop();
    asked = { recipe, brush };
    ready = new Promise((done) => {
      given = () => done(false);
      ask({ kind: "make", recipe, brush }, (got) => {
        if (got.problem) { stop(); viewer.setClay(null); told("problem", got.problem); return done(false); }
        if (got.skin) { viewer.setClay(got); return told("quick"); }
        busy = false;
        viewer.paintClay(got.pictures);
        told("fine");
        return done(true);
      });
    });
    return ready;
  }

  /** { glb, speeds } of the hero on the stage, `height` in metres. */
  async function file(height) {
    if (!(await ready)) throw new Error("the clay hero is not ready");
    return new Promise((done, fail) => {
      given = () => fail(new Error("the hero changed while its file was made"));
      ask({ kind: "file", recipe: asked.recipe, brush: asked.brush, height }, (got) => { busy = false; if (got.problem) fail(new Error(got.problem)); else done(got); });
    });
  }

  return { show, stop, file, whole: () => ready };
}

/** What a page tells while the clay is worked; the block hero stands in until then. */
export const CLAY_SAYS = {
  start: "Kneading the clay. Your hero stands in blocks until it is ready.", quick: "Clay. The fine marks are still coming.",
  fine: "Clay is ready.", problem: "The clay did not work here, so you see blocks:",
};
