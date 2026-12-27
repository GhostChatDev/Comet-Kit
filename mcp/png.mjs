// Pure Node PNG encoder + small previews (no native modules, no child_process).
import { deflateSync } from "node:zlib";
import { Canvas } from "../mech/canvas.mjs";

export { Canvas };

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)), false);
  return out;
}

/** Encode RGBA8 pixels into a valid PNG file. */
export function encodePng(width, height, rgba) {
  const raw = new Uint8Array(height * (width * 4 + 1));
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 4 + 1);
    raw[row] = 0;
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), row + 1);
  }
  const ihdr = new Uint8Array(13), v = new DataView(ihdr.buffer);
  v.setUint32(0, width, false); v.setUint32(4, height, false);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const head = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [head, chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", new Uint8Array(0))];
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

const hexRgb = (hex, fallback = [204, 204, 204]) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
  return m ? [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)] : fallback;
};

/** Isometric shaded preview of a 3D/voxel recipe using voxelizeRecipe. */
export async function spritePreviewPng(recipe, maxSize = 256) {
  const { voxelizeRecipe, colourHex } = await import("../site/recipe-voxels.js");
  const vox = voxelizeRecipe(recipe);
  const { rgb, w, l, h } = vox;
  const pts = [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const proj = (x, y, z) => [(x - y) * 0.866, (x + y) * 0.5 - z];
  for (let z = 0; z < h; z += 1) {
    for (let y = 0; y < l; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const col = rgb[z * l * w + y * w + x];
        if (!col) continue;
        const [px, py] = proj(x, y, z);
        minX = Math.min(minX, px); maxX = Math.max(maxX, px);
        minY = Math.min(minY, py); maxY = Math.max(maxY, py);
        pts.push({ x, y, z, col });
      }
    }
  }
  const span = Math.max(1, maxX - minX, maxY - minY);
  const s = (maxSize - 24) / span;
  const c = new Canvas(maxSize, maxSize);
  const map = ([px, py, pz]) => [12 + (px - minX) * s + (maxSize - 24 - (maxX - minX) * s) / 2, 12 + (py - minY) * s + (maxSize - 24 - (maxY - minY) * s) / 2, pz];
  // Orthographic depth towards camera for voxel preview (yaw -0.55, pitch 0.38, matching meshPreviewPng).
  const C_rec = [-0.4715, 0.5759, 0.6617];
  const mapVox = (x, y, z) => {
    const sx = (x - y) * 0.866, sy = (x + y) * 0.5 - z;
    return map([sx, sy, x * C_rec[0] + y * C_rec[1] + z * C_rec[2]]);
  };
  for (const v of pts) {
    const p000 = mapVox(v.x, v.y, v.z), p100 = mapVox(v.x + 1, v.y, v.z), p010 = mapVox(v.x, v.y + 1, v.z), p110 = mapVox(v.x + 1, v.y + 1, v.z);
    const p001 = mapVox(v.x, v.y, v.z + 1), p101 = mapVox(v.x + 1, v.y, v.z + 1), p011 = mapVox(v.x, v.y + 1, v.z + 1), p111 = mapVox(v.x + 1, v.y + 1, v.z + 1);
    const r = (v.col >> 16) & 255, g = (v.col >> 8) & 255, b = v.col & 255;
    c.tri(p001, p101, p111, [Math.min(255, r * 1.15 | 0), Math.min(255, g * 1.15 | 0), Math.min(255, b * 1.15 | 0)]);
    c.tri(p001, p111, p011, [Math.min(255, r * 1.15 | 0), Math.min(255, g * 1.15 | 0), Math.min(255, b * 1.15 | 0)]);
    c.tri(p010, p110, p111, [r * 0.85 | 0, g * 0.85 | 0, b * 0.85 | 0]);
    c.tri(p010, p111, p011, [r * 0.85 | 0, g * 0.85 | 0, b * 0.85 | 0]);
    c.tri(p100, p110, p111, [r * 0.65 | 0, g * 0.65 | 0, b * 0.65 | 0]);
    c.tri(p100, p111, p101, [r * 0.65 | 0, g * 0.65 | 0, b * 0.65 | 0]);
    void colourHex;
  }
  return encodePng(maxSize, maxSize, c.rgba);
}

/** Orthographic preview of Manifold parts from the same default camera angle as 3d.html (yaw -0.55, pitch 0.38). Caller deletes part solids afterwards. */
export function meshPreviewPng(parts, palette = {}, maxSize = 320, view = {}) {
  const yaw = view.yaw ?? -0.55, pitch = view.pitch ?? 0.38;
  // three.js page space is (x, z, y) for recipe (x, y, z); camera offset direction in three space:
  const camThree = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  // In recipe coords (x, y=three.Z, z=three.Y): camera sits along C_rec.
  const C_rec = [camThree[0], camThree[2], camThree[1]];
  // xAxis = normalize(cross(worldUp(0,1,0), camThree)) in three space, mapped back to recipe coords.
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const norm = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const xThree = norm(cross([0, 1, 0], camThree)); // right on screen (in three space)
  const yThree = norm(cross(camThree, xThree));     // up on screen (in three space)
  const R_rec = [xThree[0], xThree[2], xThree[1]];  // right on screen (recipe coords)
  const U_rec = [yThree[0], yThree[2], yThree[1]];  // up on screen (recipe coords)
  const lightRec = norm([18, 24, 34]);              // 3d.html sun position (18, 34, 24) in three space
  const project = (p) => [dot(p, R_rec), -dot(p, U_rec), dot(p, C_rec)];

  const tris = [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const part of parts) {
    const mesh = part.solid.getMesh(), n = mesh.numProp || 3;
    const base = hexRgb(palette[part.colour] || part.colour);
    const verts = [];
    for (let i = 0; i < mesh.vertProperties.length; i += n) verts.push([mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]]);
    for (let i = 0; i + 2 < mesh.triVerts.length; i += 3) {
      const va = verts[mesh.triVerts[i]], vb = verts[mesh.triVerts[i + 1]], vd = verts[mesh.triVerts[i + 2]];
      const a = project(va), b = project(vb), d = project(vd);
      minX = Math.min(minX, a[0], b[0], d[0]); maxX = Math.max(maxX, a[0], b[0], d[0]);
      minY = Math.min(minY, a[1], b[1], d[1]); maxY = Math.max(maxY, a[1], b[1], d[1]);
      const u = [vb[0] - va[0], vb[1] - va[1], vb[2] - va[2]], v = [vd[0] - va[0], vd[1] - va[1], vd[2] - va[2]];
      const cr = cross(u, v);
      const cl = Math.hypot(...cr) || 1;
      const nDotL = dot(cr, lightRec) / cl;
      const lit = Math.min(1.2, Math.max(0.42, 0.52 + 0.68 * Math.max(0, nDotL) + 0.12 * Math.max(0, -nDotL)));
      tris.push({ a, b, d, col: base.map((c) => Math.min(255, Math.round(c * lit))) });
    }
  }
  const c = new Canvas(maxSize, maxSize, [238, 240, 232]); // same #eef0e8 stage background as 3d.html
  if (tris.length) {
    const s = (maxSize - 24) / Math.max(1, maxX - minX, maxY - minY);
    const map = (p) => [12 + (p[0] - minX) * s + (maxSize - 24 - (maxX - minX) * s) / 2, 12 + (p[1] - minY) * s + (maxSize - 24 - (maxY - minY) * s) / 2, p[2]];
    for (const t of tris) c.tri(map(t.a), map(t.b), map(t.d), t.col);
  }
  return encodePng(maxSize, maxSize, c.rgba);
}

/** The strip, its light strip and the metadata of a recipe, as recipe.py writes them. */
export async function spriteStripPng(recipe) {
  const { exportRecipe } = await import("../site/recipe-export.js");
  const { strip, light, meta } = exportRecipe(recipe);
  return { png: encodePng(strip.width, strip.height, strip.rgba), light: encodePng(light.width, light.height, light.rgba), meta };
}
