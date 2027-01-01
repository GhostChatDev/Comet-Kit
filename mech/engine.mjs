// The exact engine (replicad on OpenCascade, in mech/engine/), loaded once and only when a part is made: it is 23 MB.
// The same file works in Node and in a browser. Nothing is fetched from anywhere but the kit's own folder.
let ready = null;

const bytes = async (url) => {
  if (url.protocol === "file:") return (await import("node:fs")).readFileSync(url);
  const r = await fetch(url);
  if (!r.ok) throw new Error(`its file did not load (${r.status})`);
  return new Uint8Array(await r.arrayBuffer());
};

/** All functions of replicad, ready to use. */
export function loadEngine() {
  ready ||= (async () => {
    const [{ default: init }, cad, wasmBinary] = await Promise.all([
      import("./engine/opencascade/replicad_single.js"), import("./engine/replicad/replicad.js"), bytes(new URL("./engine/opencascade/replicad_single.wasm", import.meta.url)),
    ]);
    // It likes to talk; the tools speak over the same line, so it stays silent.
    cad.setOC(await init({ wasmBinary, print() {}, printErr() {} }));
    return cad;
  })().catch((err) => { ready = null; throw err; });
  return ready;
}
/** The words of an error, also of one thrown inside the engine, which has none a person could read. */
export const why = (err) => (err instanceof Error && err.message ? err.message : "the shape does not work out");
