// Load pinned manifold-3d 4.0.0 (Apache-2.0) once, in Node or the browser.
import Module from "./vendor/manifold.js";

let ready = null;

export function loadManifold() {
  if (!ready) {
    ready = Module({
      locateFile: (name) => new URL(`./vendor/${name}`, import.meta.url).href,
    }).then((m) => {
      m.setup();
      return m;
    });
  }
  return ready;
}
