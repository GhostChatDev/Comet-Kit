// One recipe part -> smooth Manifold solid at exact `at` and `size` (no voxels).
import Module from "../site/vendor/manifold/manifold.js";

export const QUALITY = 48;
let runtime = null;

export function loadManifold() {
  if (!runtime) {
    const wasmUrl = "https://cdn.jsdelivr.net/npm/manifold-3d@4.0.0/manifold.wasm";
    runtime = fetch(wasmUrl)
      .then((r) => {
        if (!r.ok) throw new Error(`cannot load manifold.wasm (HTTP ${r.status})`);
        return r.arrayBuffer();
      })
      .then((wasmBinary) => Module({ wasmBinary }))
      .then((m) => { m.setup(); return m; });
  }
  return runtime;
}

function align(m, along) {
  if (along === "x") return m.rotate([0, 90, 0]); // +z -> +x
  if (along === "y") return m.rotate([-90, 0, 0]); // +z -> +y
  return m;
}

// Scale a solid to exactly size [sx, sy, sz] and place its low corner at `at`.
function fit(m, size, at) {
  const bb = m.boundingBox();
  const span = bb.max.map((v, i) => v - bb.min[i]);
  const scale = size.map((v, i) => (span[i] > 0 ? v / span[i] : 1));
  const out = m.translate(bb.min.map((v) => -v)).scale(scale).translate(at);
  m.delete();
  return out;
}

/**
 * One recipe part as a Manifold solid with bounding box exactly at..at+size.
 * Caller owns the result and must call .delete() when done.
 */
export function partSolid(M, part) {
  const { Manifold, CrossSection } = M;
  const size = part.size.map(Number);
  const at = part.at.map(Number);
  const kind = part.shape;
  const along = part.along || (kind === "gable" ? "y" : "z");
  let raw;

  if (kind === "sphere") {
    raw = Manifold.sphere(1, QUALITY);
  } else if (kind === "gable") {
    // Unit triangle extruded 1. (X,Y,Z) = (ext, u, v) puts ridge on X and height on Z.
    const tri = new CrossSection([[[-0.5, 0], [0.5, 0], [0, 1]]]);
    if (along === "x") {
      raw = Manifold.extrude(tri, 1).transform([0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1]);
    } else {
      // (X,Y,Z) = (-u, ext, v): ridge along Y, height along Z.
      raw = Manifold.extrude(tri, 1).transform([-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1]);
    }
    tri.delete();
    return fit(raw, size, at);
  } else if (kind === "box") {
    const sq = new CrossSection([[[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]]);
    raw = Manifold.extrude(sq, 1, undefined, 0, part.top ?? 1, false);
    sq.delete();
  } else if (kind === "cylinder" || kind === "cone") {
    const top = part.top ?? (kind === "cone" ? 0 : 1);
    raw = Manifold.cylinder(1, 1, top, QUALITY, false);
  } else {
    throw new Error(`unknown shape: ${kind}`);
  }
  raw = align(raw, along);
  return fit(raw, size, at);
}
