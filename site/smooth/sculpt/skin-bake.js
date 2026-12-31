// Turns a made person into the skin of the game model: its own mesh with a flat layout, and
// three pictures (colour, normal, roughness). Form and openness are read from the formula.
import { layout } from "./body-uv.js";
import { lipLine, eyeEdge } from "./body-head.js";
import { slope } from "./body-field.js";
import { addTangents } from "../tangents.js";
import { fillRound } from "../raster.js";

const { max, min, abs, floor, ceil, hypot } = Math;
const EYE_AT = (k) => [0, 1, 2].map(k);

/** Which quads are bare skin: the head, the neck's front and the hands. */
export function skinQuads(P) {
  const { field: F, measure: m, quads, charts, positions: at } = P;
  return quads.map((q, f) => {
    const kind = charts[f].replace(/_r$/, "");
    if (["ear", "mouth", "crown"].includes(kind)) return "head";
    if (["hand", "index", "middle", "ring", "little", "thumb"].includes(kind)) return "hand";
    if (kind !== "body") return null;
    const [x, y] = [0, 1].map((k) => q.reduce((s, v) => s + at[v * 3 + k] / 4, 0));
    return (y > F.centre[1] - 0.62 * F.H && abs(x) < 0.6 * F.H) || (y > min(m.y.neck - 0.012, F.centre[1] - 0.76 * F.H) && abs(x) < m.w.neck * 1.25) ? "head" : null;
  });
}

// The lips turn in, so rolled with the rest of the head they would lie over one another in
// the picture: they are laid flat from the front instead.
function lipCharts(P, quads, charts) {
  const { centre: c, H, marks } = P.field, { mouth } = marks;
  return charts.map((chart, f) => {
    if (!chart.startsWith("body")) return chart;
    const lips = quads[f].every((v) => {
      const x = abs(P.positions[v * 3] - c[0]) / H, y = (P.positions[v * 3 + 1] - c[1]) / H, z = (P.positions[v * 3 + 2] - c[2]) / H;
      return z > 0.2 && x < mouth.w * 1.3 && abs(y - lipLine(marks, x)) < mouth.lip * 1.9;
    });
    // Each lip is a piece of its own: laid flat together, the upper one would cover the lower.
    if (lips) {
      const above = quads[f].reduce((s, v) => s + (P.positions[v * 3 + 1] - c[1]) / H - lipLine(marks, abs(P.positions[v * 3] - c[0]) / H), 0);
      return above > 0 ? "lips" : "lowlip";
    }
    // The nose sticks out and turns under itself, and the skin down to the lips goes with it.
    const { nose } = marks;
    if (quads[f].every((v) => {
      const x = abs(P.positions[v * 3] - c[0]) / H, y = (P.positions[v * 3 + 1] - c[1]) / H;
      return P.positions[v * 3 + 2] > c[2] + 0.28 * H && x < 0.098 && y > mouth.y - 0.01 && y < nose.y + 0.092;
    })) return "nose";
    // The lids turn in too.
    const { eye } = marks;
    if (quads[f].every((v) => {
      const x = abs(P.positions[v * 3] - c[0]) / H, y = (P.positions[v * 3 + 1] - c[1]) / H;
      return P.positions[v * 3 + 2] > c[2] + 0.2 * H && abs(x - eye.x) < eye.w * 1.5 && abs(y - eye.y) < 0.07;
    })) return "lids";
    // Under the chin the skin faces down: laid flat from below.
    const [a, b, d, e] = quads[f].map((v) => [0, 1, 2].map((k) => P.positions[v * 3 + k]));
    const u = [0, 1, 2].map((k) => d[k] - a[k]), w = [0, 1, 2].map((k) => e[k] - b[k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const low = (a[1] - c[1]) / H < mouth.y - 0.1 && (a[2] - c[2]) / H > 0.05;
    if (low && n[1] < -0.45 * hypot(...n)) return "under";
    // What looks forward is laid flat from the front: round the features nothing is squeezed.
    const front = abs(n[2]) > 0.5 * hypot(...n) && quads[f].every((v) => P.positions[v * 3 + 2] > c[2] + 0.12 * H && P.positions[v * 3 + 1] > c[1] + (mouth.y - 0.11) * H && P.positions[v * 3 + 1] < c[1] + 0.34 * H);
    return front ? "front" : chart;
  });
}

/** The head as a mesh of its own. */
export function headMesh(P) {
  const kinds = skinQuads(P);
  return meshFrom(P, (f) => kinds[f] === "head", (quads, charts) => lipCharts(P, quads, charts));
}

/** The chosen quads as a mesh, one vertex for each corner and place in the picture. */
export function meshFrom(P, want, chartsOf) {
  const { centre: c, H, marks } = P.field, pick = (list) => list.filter((_, f) => want(f));
  const quads = pick(P.quads), charts = chartsOf(quads, pick(P.charts));
  const L = layout({ positions: P.positions, quads, charts }, P.measure, { border: 0.006 });
  const seen = new Map(), positions = [], normals = [], uv = [], indices = [], of = [], from = [];
  const at = (v) => [0, 1, 2].map((k) => P.positions[v * 3 + k]);
  quads.forEach((q, f) => {
    const id = q.map((v, corner) => {
      const [u, w] = L.faceUv[f][corner], key = `${v},${u.toFixed(5)},${w.toFixed(5)}`;
      if (!seen.has(key)) {
        seen.set(key, positions.length / 3);
        positions.push(...at(v));
        from.push(v);
        const x = abs(P.positions[v * 3] - c[0]) / H, y = (P.positions[v * 3 + 1] - c[1]) / H;
        const met = P.positions[v * 3 + 2] > c[2] + 0.2 * H && x < marks.mouth.w * 1.05 && abs(y - lipLine(marks, x)) < 0.004;
        normals.push(...(met ? [0, 0, 1] : [0, 1, 2].map((k) => P.normals[v * 3 + k])));
        uv.push(u, w);
      }
      return seen.get(key);
    });
    const d = (a, b) => hypot(...EYE_AT((k) => P.positions[q[a] * 3 + k] - P.positions[q[b] * 3 + k]));
    for (const t of d(0, 2) <= d(1, 3) ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) {
      indices.push(...t.map((c) => id[c]));
      of.push(charts[f].replace(/_r$/, ""));
    }
  });
  const mesh = { positions: Float32Array.from(positions), normals: Float32Array.from(normals), uv: Float32Array.from(uv), indices: Uint32Array.from(indices), chartOf: of, from: Uint32Array.from(from) };
  return addTangents(mesh);
}

// Calls see(texel, triangle, weights) for the texels of every triangle.
export function texels(mesh, size, filled, see) {
  const { uv, indices: I } = mesh;
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
    const ax = uv[a * 2] * size - 0.5, ay = uv[a * 2 + 1] * size - 0.5, bx = uv[b * 2] * size - 0.5 - ax, by = uv[b * 2 + 1] * size - 0.5 - ay;
    const cx = uv[c * 2] * size - 0.5 - ax, cy = uv[c * 2 + 1] * size - 0.5 - ay, det = bx * cy - cx * by;
    if (!det) continue;
    const slack = [-1.2 * hypot(bx - cx, by - cy) / abs(det), -1.2 * hypot(cx, cy) / abs(det), -1.2 * hypot(bx, by) / abs(det)];
    for (let y = max(0, floor(ay + min(0, by, cy) - 1)); y <= min(size - 1, ceil(ay + max(0, by, cy) + 1)); y += 1) {
      for (let x = max(0, floor(ax + min(0, bx, cx) - 1)); x <= min(size - 1, ceil(ax + max(0, bx, cx) + 1)); x += 1) {
        const v = ((x - ax) * cy - cx * (y - ay)) / det, w = (bx * (y - ay) - (x - ax) * by) / det, u = 1 - v - w;
        if (u < slack[0] || v < slack[1] || w < slack[2]) continue;
        const i = y * size + x, inside = u >= -1e-9 && v >= -1e-9 && w >= -1e-9;
        if (filled[i] === 2 || (filled[i] && !inside)) continue;
        filled[i] = inside ? 2 : 1;
        see(i, t, [a, b, c], [u, v, w]);
      }
    }
  }
}

const blend = (arr, ids, w, wide) => Array.from({ length: wide }, (_, k) => w[0] * arr[ids[0] * wide + k] + w[1] * arr[ids[1] * wide + k] + w[2] * arr[ids[2] * wide + k]);
const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
const frame = (mesh, ids, w) => {
  const n = unit(blend(mesh.normals, ids, w, 3)), t4 = blend(mesh.tangents, ids, w, 4);
  const k = t4[0] * n[0] + t4[1] * n[1] + t4[2] * n[2], t = unit([0, 1, 2].map((i) => t4[i] - n[i] * k));
  const side = mesh.tangents[ids[0] * 4 + 3];
  return { n, t, b: [(n[1] * t[2] - n[2] * t[1]) * side, (n[2] * t[0] - n[0] * t[2]) * side, (n[0] * t[1] - n[1] * t[0]) * side] };
};

/** The formula's own normal and openness, per texel: [normal x, y, z, open]. */
export function formPicture(mesh, field, size = 768) {
  const out = new Float32Array(size * size * 4), filled = new Uint8Array(size * size), f = field.distance;
  const { centre: c, H, marks: { eye } } = field;
  texels(mesh, size, filled, (i, t, ids, w) => {
    const p = blend(mesh.positions, ids, w, 3), own = unit(blend(mesh.normals, ids, w, 3)), chart = mesh.chartOf[t / 3];
    let q = p, n = own;
    const at = field.back ? field.back(p) : p, px = abs(at[0] - c[0]) / H, py = (at[1] - c[1]) / H, [hi, lo] = eyeEdge(field.marks, max(-1, min(1, (px - eye.x) / eye.w)));
    // The lid's own band beside the opening; its fold above is read from the form.
    const off = p[2] > c[2] ? max(abs(px - eye.x) - eye.w * 1.3, py - hi - 0.009, lo - 0.011 - py) : 1, lid = off < 0;
    // Where the lips meet, the net turns in: its calm normal is kept there.
    const seam = (chart === "lips" || chart === "lowlip") && abs(py - lipLine(field.marks, px)) < 0.0012;
    if (chart !== "ear" && chart !== "mouth" && !lid && !seam) {
      for (let s = 0; s < 6; s += 1) {
        const d = f(...q);
        if (abs(d) < 6e-5) break;
        const g = slope(f, ...q, 0.0006), step = max(-0.004, min(0.004, d));
        q = q.map((v, k) => v - g[k] * step);
      }
      const g = slope(f, ...q, 0.0012), drape = /^(arm|leg|body|hand)/.test(chart) && !field.back, feature = chart === "lips" || chart === "lowlip" || chart === "nose";
      // Lids are laid off the formula, and in folds it can face away: there the net is right.
      // The nearer the two agree the more of the formula's normal is taken, so no plate shows.
      const far = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), top = feature || chart === "lids" ? 0.006 : drape ? 0.018 : 0.0035, less = (v, a, b) => max(0, min(1, (b - v) / (b - a)));
      if (abs(f(...q)) < 2e-3 && far < top) {
        // Every doubt fades the formula out softly: a hard yes or no would show as a line.
        // At the eye's inner corner lid, nose and socket meet in one point: the net is calmer there.
        const k = min(1, max(0, hypot((px - eye.x + eye.w * 1.02) / 0.042, (py - eye.y) / 0.062) - 1) * 2.5) * less(abs(f(...q)), 4e-4, 2e-3) * less(far, top * 0.5, top) * min(1, off / 0.007) * max(0, min(1, (g[0] * own[0] + g[1] * own[1] + g[2] * own[2] - (feature ? -0.3 : drape ? 0 : 0.5)) / 0.25));
        n = unit(own.map((v, j) => v + (g[j] - v) * k));
      } else q = p;
    }
    let shut = 0;
    for (const [h, k] of [[0.004, 60], [0.012, 24], [0.03, 9]]) shut += max(0, h - f(q[0] + own[0] * h, q[1] + own[1] * h, q[2] + own[2] * h)) * k;
    // Ears and lids are not quite the formula's own form, which would leave dark specks there.
    out.set([...n, chart === "ear" ? 0.92 : max(lid ? 0.85 : chart === "lips" || chart === "lowlip" ? 0.72 : chart === "lids" ? 0.66 : /^(arm|leg|body|hand)/.test(chart) && !field.back ? 0.7 : 0.45, 1 - shut * 0.42)], i * 4);
  });
  return { size, data: out, filled };
}

const read = (pic, u, v, k) => {
  const x = max(0, min(pic.size - 1.001, u * pic.size - 0.5)), y = max(0, min(pic.size - 1.001, v * pic.size - 0.5));
  const i = floor(x), j = floor(y), a = x - i, b = y - j;
  let sum = 0, all = 0;
  for (const [di, dj, w] of [[0, 0, (1 - a) * (1 - b)], [1, 0, a * (1 - b)], [0, 1, (1 - a) * b], [1, 1, a * b]]) {
    const n = (j + dj) * pic.size + i + di;
    if (pic.filled[n]) { sum += pic.data[n * 4 + k] * w; all += w; }
  }
  return all ? sum / all : null;
};

/** `paint(x, y, z, chart, relief)`: with `relief` only the bump is wanted.
 *  Colour, normal and roughness of the head, `size` square, from a paint of skin-paint.js. Size 0 paints nothing:
 *  the shape alone. `formSize` is the inner picture of the form; a small one is quick, for a preview. */
export function bakeSkin(mesh, field, paint, { size = 1024, cloth = false, formSize = cloth ? min(512, size) : 768, form: given = null } = {}) {
  if (!size) return { colour: null, normal: null, orm: null };
  const form = given || formPicture(mesh, field, formSize);
  const colour = new Uint8Array(size * size * 3), normal = new Uint8Array(size * size * 3), orm = new Uint8Array(size * size * 3);
  const filled = new Uint8Array(size * size), step = 0.0007;
  texels(mesh, size, filled, (i, t, ids, w) => {
    const p = blend(mesh.positions, ids, w, 3), { n, t: T, b: B } = frame(mesh, ids, w), uv = blend(mesh.uv, ids, w, 2);
    // The inside of the mouth is a dark pocket.
    const here = mesh.chartOf[t / 3] === "mouth" ? { colour: [84, 34, 32], rough: 0.6, bump: 0 } : paint(...p, mesh.chartOf[t / 3]);
    const got = [0, 1, 2, 3].map((k) => read(form, uv[0], uv[1], k));
    const real = got[0] === null ? n : unit(got.slice(0, 3)), ao = got[3] ?? 1;
    // The fine relief: how the height changes along the picture's own two directions.
    const rise = (d) => (paint(p[0] + d[0] * step, p[1] + d[1] * step, p[2] + d[2] * step, mesh.chartOf[t / 3], true).bump - here.bump) / step;
    const dot = (a) => real[0] * a[0] + real[1] * a[1] + real[2] * a[2];
    const out = unit([dot(T) - rise(T), dot(B) - rise(B), max(0.2, dot(n))]);
    // Openness goes into the colour warm, the way light dies under skin.
    const warm = cloth ? [ao ** 0.62, ao ** 0.68, ao ** 0.7] : [ao ** 0.3, ao ** 0.55, ao ** 0.62];
    for (let k = 0; k < 3; k += 1) {
      colour[i * 3 + k] = max(0, min(255, here.colour[k] * warm[k] + 0.5));
      normal[i * 3 + k] = max(0, min(255, (out[k] + 1) * 127.5 + 0.5));
    }
    orm.set([255, Math.round(here.rough * 255), Math.round((here.metal || 0) * 255)], i * 3);
  });
  fillRound(colour, filled, size);
  fillRound(normal, filled, size, [128, 128, 255]);
  fillRound(orm, filled, size);
  const pic = (rgb) => ({ w: size, h: size, rgb });
  return { colour: pic(colour), normal: pic(normal), orm: pic(orm), filled };
}
