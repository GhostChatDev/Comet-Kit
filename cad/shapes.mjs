// One recipe part -> smooth Manifold solid at exact `at` and `size` (no voxels).
import Module from "../site/vendor/manifold/manifold.js";

export const QUALITY = 48;
let runtime = null;

export function loadManifold() {
  if (!runtime) {
    const wasmUrl = "https://cdn.jsdelivr.net/npm/manifold-3d@4.0.0/manifold.wasm";
    runtime = (async () => {
      // Prefer a local manifold.wasm when one sits beside manifold.js (Node tests).
      try {
        const { readFileSync } = await import("node:fs");
        const url = new URL("../site/vendor/manifold/manifold.wasm", import.meta.url);
        return new Uint8Array(readFileSync(url)).buffer;
      } catch {}
      const r = await fetch(wasmUrl);
      if (!r.ok) throw new Error(`cannot load manifold.wasm (HTTP ${r.status})`);
      return r.arrayBuffer();
    })()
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
    // top: 0 = pointed ridge (default), 0.5 = ridge half as wide as the foot.
    // Cross-section width tapers from 1 at the foot to `top` at the ridge (height v = 1).
    const top = part.top ?? 0;
    const tri = new CrossSection([[top > 0
      ? [[-0.5, 0], [0.5, 0], [top / 2, 1], [-top / 2, 1]]
      : [[-0.5, 0], [0.5, 0], [0, 1]]]]);
    if (along === "x") {
      // Columns = where local (u, v, ext) go: u->Y (width), v->Z (height), ext->X (ridge).
      raw = Manifold.extrude(tri, 1).transform([0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1]);
    } else {
      // u->X (width), v->Z (height), ext->Y (ridge).
      raw = Manifold.extrude(tri, 1).transform([1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1]);
    }
    // Note: do not call tri.delete() here; manifold-3d 4.0.0 can reference the cross-section's
    // memory lazily and deleting it causes NonFiniteVertex on later solids.
    return fit(raw, size, at);
  } else if (kind === "lattice") {
    // Flat grid of 1-unit bars: thin axis = smallest size; bars every 3 cells plus the far edge.
    const thin = size.indexOf(Math.min(...size));
    const bars = [];
    for (const axis of [0, 1, 2].filter((i) => i !== thin)) {
      const starts = [];
      for (let k = 0; k < size[axis]; k += 3) starts.push(k);
      if (!starts.includes(size[axis] - 1)) starts.push(size[axis] - 1);
      for (const k of starts) {
        const bSize = size.slice();
        bSize[axis] = 1;
        bSize[thin] = size[thin];
        const bAt = at.slice();
        bAt[axis] += k;
        bars.push(Manifold.cube(bSize, false).translate(bAt));
      }
    }
    raw = bars[0];
    for (let i = 1; i < bars.length; i += 1) {
      const next = raw.add(bars[i]);
      raw.delete();
      bars[i].delete();
      raw = next;
    }
    return fit(raw, size, at);
  } else if (kind === "box") {
    const sq = new CrossSection([[[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]]);
    raw = Manifold.extrude(sq, 1, undefined, 0, part.top ?? 1, false);
    // Keep sq alive: deleting CrossSection early corrupts later extrusions in manifold-3d 4.0.0.
  } else if (kind === "cylinder" || kind === "cone") {
    const top = part.top ?? (kind === "cone" ? 0 : 1);
    raw = Manifold.cylinder(1, 1, top, QUALITY, false);
  } else {
    throw new Error(`unknown shape: ${kind}`);
  }
  raw = align(raw, along);
  return fit(raw, size, at);
}
