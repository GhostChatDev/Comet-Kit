// A STEP file as the beginning of a part. Who may read which file is not decided here: the tools hand in a reader (mcp/tools_measure.mjs).
import { why } from "./engine.mjs";

const NAME = /^[\p{L}\p{N}_][\p{L}\p{N}_ .()-]{0,100}\.(step|stp)$/iu, MOST_BODIES = 50;
export const isStepName = (name) => typeof name === "string" && NAME.test(name) && !name.includes("..");

let read = null;
/** read(name) -> bytes, or it throws a sentence. Without one, a part with an import is refused. */
export const setStepReader = (fn) => { read = fn; };

/** The solids of a STEP file, in millimetres whatever unit it was written in. */
export async function solidsOfStep(cad, name) {
  if (!read) throw new Error("a STEP file can only be opened by the tools on your own computer");
  const bytes = read(name);
  let shape;
  try { shape = await cad.importSTEP(new Blob([bytes])); } catch (err) { throw new Error(`"${name}" could not be read as a STEP file: ${why(err)}`); }
  const solids = [...cad.iterTopo(shape.wrapped, "solid")].map((s) => cad.cast(s)).filter((s) => cad.measureVolume(s) > 1e-6);
  if (!solids.length) throw new Error(`"${name}" holds no solid body, only surfaces or lines`);
  if (solids.length > MOST_BODIES) throw new Error(`"${name}" holds ${solids.length} bodies, at most ${MOST_BODIES} can be opened`);
  return solids;
}
