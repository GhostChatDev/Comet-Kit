// One recipe part -> smooth Manifold solid at exact `at` and `size` (no voxels).
// Works both from the repo (cad/ beside site/) and from dist/site (cad/ beside vendor/).
let Module, wasmBase64;
// A page under /site/ is served from the repo: try that folder first, so no 404.
const BASES = ["../vendor/manifold", "../site/vendor/manifold"];
if (/\/site\/[^/]*$/.test(globalThis.location?.pathname || "")) BASES.reverse();
for (const base of BASES) {
  try {
    ({ default: Module } = await import(`${base}/manifold.js`));
    ({ default: wasmBase64 } = await import(`${base}/wasm-data.js`));
    break;
  } catch {}
}
if (!Module) throw new Error("cannot load manifold.js from site/vendor/manifold");

export const QUALITY = 48;
let runtime = null;

function base64Bytes(b64) {
  if (typeof atob === "function") {
    const s = atob(b64);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i += 1) out[i] = s.charCodeAt(i);
    return out.buffer;
  }
  const { Buffer } = globalThis;
  const b = Buffer.from(b64, "base64");
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
}

export function loadManifold() {
  if (!runtime) {
    runtime = Module({ wasmBinary: base64Bytes(wasmBase64) }).then((m) => { m.setup(); return m; });
  }
  return runtime;
}

function align(m, along) {
  if (along === "x") return m.rotate([0, 90, 0]); // +z -> +x
  if (along === "y") return m.rotate([-90, 0, 0]); // +z -> +y
  return m;
}

// The solid fn makes of m; m is freed. Manifold objects stay in memory until deleted.
function then(m, fn) {
  const next = fn(m);
  if (next !== m) m.delete();
  return next;
}

// Scale a solid to exactly size [sx, sy, sz] and place its low corner at `at`.
function fit(m, size, at) {
  const bb = m.boundingBox();
  const span = bb.max.map((v, i) => v - bb.min[i]);
  const scale = size.map((v, i) => (span[i] > 0 ? v / span[i] : 1));
  return then(then(then(m, (s) => s.translate(bb.min.map((v) => -v))), (s) => s.scale(scale)), (s) => s.translate(at));
}

// Rounded box with exact outer bounds `at`..`at+size`: convex hull of 8 corner balls.
function roundedBox(M, size, at, radius) {
  const r = Math.max(0.001, Math.min(Number(radius), Math.min(...size) / 2));
  const balls = [];
  for (const x of [r, size[0] - r]) {
    for (const y of [r, size[1] - r]) {
      for (const z of [r, size[2] - r]) {
        balls.push(then(M.Manifold.sphere(r, QUALITY), (s) => s.translate([at[0] + x, at[1] + y, at[2] + z])));
      }
    }
  }
  const out = M.Manifold.hull(balls);
  for (const b of balls) b.delete();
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
    const poly = top > 0
      ? [[-0.5, 0], [0.5, 0], [top / 2, 1], [-top / 2, 1]]
      : [[-0.5, 0], [0.5, 0], [0, 1]];
    const tri = new CrossSection([poly]);
    if (along === "x") {
      // u->Y (width tapers), v->Z (height), extrusion->X (ridge).
      raw = then(Manifold.extrude(tri, 1), (s) => s.transform([0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1]));
    } else {
      // u->X (width tapers), v->Z (height), extrusion->Y (ridge).
      raw = then(Manifold.extrude(tri, 1), (s) => s.transform([1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1]));
    }
    tri.delete();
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
    sq.delete();
    if (part.round > 0) {
      raw = then(raw, (s) => align(s, along));
      raw = fit(raw, size, at);
      const rb = roundedBox(M, size, at, part.round);
      const out = raw.intersect(rb);
      raw.delete();
      rb.delete();
      return fit(out, size, at);
    }
  } else if (kind === "cylinder" || kind === "cone") {
    const top = part.top ?? (kind === "cone" ? 0 : 1);
    raw = Manifold.cylinder(1, 1, top, QUALITY, false);
  } else {
    throw new Error(`unknown shape: ${kind}`);
  }
  raw = then(raw, (m) => align(m, along));
  return fit(raw, size, at);
}
