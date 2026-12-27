// Pure Node PNG encoder + small previews (no native modules, no child_process).
import { deflateSync } from "node:zlib";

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

class Canvas {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.rgba = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i += 1) {
      this.rgba[i * 4] = 14; this.rgba[i * 4 + 1] = 34; this.rgba[i * 4 + 2] = 36; this.rgba[i * 4 + 3] = 255;
    }
  }
  px(x, y, r, g, b) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const o = (y * this.w + x) * 4;
    this.rgba[o] = r; this.rgba[o + 1] = g; this.rgba[o + 2] = b; this.rgba[o + 3] = 255;
  }
  tri(a, b, c, col) {
    const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), maxX = Math.min(this.w - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), maxY = Math.min(this.h - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    if (Math.abs(den) < 1e-9) return;
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const w0 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / den;
        const w1 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / den;
        const w2 = 1 - w0 - w1;
        if (w0 >= -0.001 && w1 >= -0.001 && w2 >= -0.001) this.px(x, y, col[0], col[1], col[2]);
      }
    }
  }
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
  const map = ([px, py]) => [12 + (px - minX) * s + (maxSize - 24 - (maxX - minX) * s) / 2, 12 + (py - minY) * s + (maxSize - 24 - (maxY - minY) * s) / 2];
  pts.sort((a, b) => (a.x + a.y - a.z * 0.8) - (b.x + b.y - b.z * 0.8));
  for (const v of pts) {
    const p000 = map(proj(v.x, v.y, v.z)), p100 = map(proj(v.x + 1, v.y, v.z)), p010 = map(proj(v.x, v.y + 1, v.z)), p110 = map(proj(v.x + 1, v.y + 1, v.z));
    const p001 = map(proj(v.x, v.y, v.z + 1)), p101 = map(proj(v.x + 1, v.y, v.z + 1)), p011 = map(proj(v.x, v.y + 1, v.z + 1)), p111 = map(proj(v.x + 1, v.y + 1, v.z + 1));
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

/** Orthographic 3/4 preview of Manifold parts. Caller deletes part solids afterwards. */
export function meshPreviewPng(parts, palette = {}, maxSize = 320) {
  const tris = [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const project = (p) => [(p[0] - p[1]) * 0.866, (p[0] + p[1]) * 0.42 - p[2] * 0.92, p[0] * 0.5 + p[1] * 0.5 + p[2] * 0.4];
  for (const part of parts) {
    const mesh = part.solid.getMesh(), n = mesh.numProp || 3;
    const base = hexRgb(palette[part.colour] || part.colour);
    const verts = [];
    for (let i = 0; i < mesh.vertProperties.length; i += n) verts.push([mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]]);
    for (let i = 0; i + 2 < mesh.triVerts.length; i += 3) {
      const a = project(verts[mesh.triVerts[i]]), b = project(verts[mesh.triVerts[i + 1]]), d = project(verts[mesh.triVerts[i + 2]]);
      minX = Math.min(minX, a[0], b[0], d[0]); maxX = Math.max(maxX, a[0], b[0], d[0]);
      minY = Math.min(minY, a[1], b[1], d[1]); maxY = Math.max(maxY, a[1], b[1], d[1]);
      const ux = b[0] - a[0], uy = b[1] - a[1], vx = d[0] - a[0], vy = d[1] - a[1];
      const lit = Math.min(1.15, Math.max(0.4, 0.62 + 0.45 * ((ux * vy - uy * vx) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1))));
      tris.push({ a, b, d, z: (a[2] + b[2] + d[2]) / 3, col: base.map((v) => Math.min(255, Math.round(v * lit))) });
    }
  }
  const c = new Canvas(maxSize, maxSize);
  if (tris.length) {
    const s = (maxSize - 24) / Math.max(1, maxX - minX, maxY - minY);
    const map = (p) => [12 + (p[0] - minX) * s + (maxSize - 24 - (maxX - minX) * s) / 2, 12 + (p[1] - minY) * s + (maxSize - 24 - (maxY - minY) * s) / 2];
    tris.sort((x, y) => x.z - y.z);
    for (const t of tris) c.tri(map(t.a), map(t.b), map(t.d), t.col);
  }
  return encodePng(maxSize, maxSize, c.rgba);
}

/** Pack voxels into a horizontal strip PNG (h slices of w x l) plus strip metadata. */
export async function spriteStripPng(recipe) {
  const { voxelizeRecipe } = await import("../site/recipe-voxels.js");
  const { rgb, w, l, h } = voxelizeRecipe(recipe);
  const width = h * w, height = l, rgba = new Uint8Array(width * height * 4);
  for (let z = 0; z < h; z += 1) {
    for (let y = 0; y < l; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const v = rgb[z * l * w + y * w + x];
        const o = (y * width + z * w + x) * 4;
        if (v) { rgba[o] = (v >> 16) & 255; rgba[o + 1] = (v >> 8) & 255; rgba[o + 2] = v & 255; rgba[o + 3] = 255; }
      }
    }
  }
  return { png: encodePng(width, height, rgba), meta: { count: h, slice_w: w, slice_h: l, squash: 0.62, spacing: 0.86, frames: 1 } };
}
