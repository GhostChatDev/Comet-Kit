// Draws a painted figure from any side, in a browser: flat planes, a soft light from the front, above his right, shade where planes lie close.
import * as T from "../site/vendor/three/three.bundle.min.js";
import { shade } from "../site/facet/brush.js";
import { unit } from "../site/facet/kit.js";

const LIGHT = unit([-0.36, 0.45, 0.82]);
/** stage(layout, canvas) -> shot({ yaw, view: [x0, y0, x1, y1] in metres, w, h, parts }) -> a canvas. parts: each part in a flat colour of its own. */
export function stage({ triangles }, picture) {
  const n = triangles.length, pos = new Float32Array(n * 9), uv = new Float32Array(n * 6), col = new Float32Array(n * 9), g = new T.BufferGeometry(), names = [...new Set(triangles.map((t) => t.part))].sort();
  triangles.forEach((t, i) => { t.p.forEach((p, k) => { pos.set(p, i * 9 + k * 3); uv.set(t.uv[k], i * 6 + k * 2); }); });
  g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("uv", new T.BufferAttribute(uv, 2)); g.setAttribute("color", new T.BufferAttribute(col, 3));
  // How open each corner lies, shared softly by the planes that meet there (our brush, site/facet/brush.js).
  const [open] = shade([{ positions: pos, normals: Float32Array.from(triangles.flatMap((t) => [...t.n, ...t.n, ...t.n])) }]);
  const map = Object.assign(new T.CanvasTexture(picture), { flipY: false, colorSpace: T.SRGBColorSpace, anisotropy: 8 }), painted = new T.MeshBasicMaterial({ map, vertexColors: true }), flat = new T.MeshBasicMaterial({ vertexColors: true });
  const mesh = new T.Mesh(g, painted), scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20), r = new T.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
  scene.add(mesh);
  return { names, shot({ yaw = 0, view, w, h, parts = false, back = null }) {
    const a = (yaw * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a), L = [LIGHT[0] * c + LIGHT[2] * s, LIGHT[1], LIGHT[2] * c - LIGHT[0] * s], fine = parts ? 1 : 3;
    triangles.forEach((t, i) => { const lit = Math.max(0, t.n[0] * L[0] + t.n[1] * L[1] + t.n[2] * L[2]), id = names.indexOf(t.part) + 1; for (let k = 0; k < 3; k += 1) { const v = t.still ? 0.8 : (0.58 + 0.52 * lit) * (0.45 + 0.55 * open[i * 3 + k] ** 0.8); col.set(parts ? [(id * 8) / 255, 0, 1] : [v * 1.02, v, v * (0.95 + 0.05 * lit)], i * 9 + k * 3); } });
    g.attributes.color.needsUpdate = true; mesh.material = parts ? flat : painted;
    r.outputColorSpace = parts ? T.LinearSRGBColorSpace : T.SRGBColorSpace; r.setPixelRatio(1); r.setSize(w * fine, h * fine); r.setClearColor(back ?? 0xffffff, back === null ? 0 : 1);
    Object.assign(cam, { left: view[0], right: view[2], bottom: view[1], top: view[3] }); cam.position.set(s * 6, 0, c * 6); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); r.render(scene, cam);
    const out = document.createElement("canvas"); out.width = w; out.height = h; const d = out.getContext("2d"); d.imageSmoothingQuality = "high"; d.drawImage(r.domElement, 0, 0, w, h); return out;
  } };
}
