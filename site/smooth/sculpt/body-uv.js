// The template's own flat layout: each limb is opened along a line on its hidden side, eased so
// that faces keep their shape, and the pieces are packed into one square.
import { sub, unit, cross, dot, add } from "./body-loft.js";
import { flatten } from "./face-flat.js";
import { handParts } from "./body-field.js";

const { atan2, PI, sqrt, max, min, abs, hypot } = Math;

/** For each kind of piece: the line it is rolled round and the side its seam lies on. */
function axes(m) {
  const J = m.joints, hand = add(J.wrist, unit(sub(J.wrist, J.elbow)), m.hand.long * 0.45);
  const list = {
    body: [[0, m.y.crotch, -0.015], [0, m.height, -0.015], [0, 0, -1]],
    arm: [J.shoulder, J.wrist, [-0.8, -0.6, 0]], leg: [J.hip, J.ankle, [-1, 0, 0]],
    foot: [J.ankle, [J.ankle[0], 0.04, J.ankle[2] + m.foot.long * 0.7], [0, -1, -0.3]],
    hand: [J.wrist, hand, [0, 0, -1]],
  };
  // Each finger is unrolled round its own true line, with the seam on the palm's side.
  const { fingers, thumb, back } = handParts(m), under = back.map((v) => -v);
  for (const [i, name] of ["index", "middle", "ring", "little", "thumb"].entries()) {
    const { joints } = fingers[i] || thumb;
    list[name] = [joints[0], joints[2], under];
  }
  return list;
}
const FLAT = { crown: [0, 1, 0], ear: [1, 0, 0], mouth: [0, 0, 1], lips: [0, 0, 1], lowlip: [0, 0, 1], under: [0, -1, 0], lids: [0, 0, 1], nose: [0, -0.3, 0.954], front: [0, 0, 1] };
// These fold over themselves from any one side; `grow` gives them more of the picture.
const FOLDED = { nose: 1.6, lids: 1.6, ear: 1 };

// What is looked at gets more of the picture than the back of the head.
const LOOKED_AT = { front: 1.9, lips: 2.4, lowlip: 2.4 };

/** `uv` for each corner of each face, the triangles' own, and how good the layout is. */
export function layout({ positions: P, quads, charts }, m, { turns = 80, border = 0.004 } = {}) {
  const at = (v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
  const rolls = axes(m), pieces = new Map();
  quads.forEach((q, f) => {
    const right = charts[f].endsWith("_r"), kind = charts[f].replace(/_r$/, "");
    // A right limb is read in the left one's mirror, so both use the same line.
    const flip = (v) => (right && !["body", "crown", "mouth"].includes(kind) ? [-v[0], v[1], v[2]] : v);
    const points = q.map((v) => flip(at(v)));
    const n = unit(cross(sub(points[2], points[0]), sub(points[3], points[1])));
    let name = kind === "body" || kind === "crown" || kind === "mouth" ? kind : charts[f];
    let flat = FLAT[kind];
    const roll = rolls[kind], d = roll && unit(sub(roll[1], roll[0]));
    // The ends of fingers and toes lie across the roll: they are laid flat on their own.
    if (d && kind !== "body" && kind !== "arm" && kind !== "leg" && abs(dot(n, d)) > 0.75) { flat = d; name += " end"; }
    if (!pieces.has(name)) pieces.set(name, { flat, roll, faces: [], wide: 0, count: 0 });
    const piece = pieces.get(name);
    piece.faces.push({ f, q, points });
    if (!flat) for (const p of points) { const r = sub(p, roll[0]), k = sub(r, d.map((x) => x * dot(r, d))); piece.wide += hypot(...k); piece.count += 1; }
  });
  const tris = [], done = [];
  for (const [name, piece] of pieces) {
    const start = [], index = new Map(), own = [];
    const radius = piece.wide / (piece.count || 1);
    for (const { f, q, points } of piece.faces) {
      let uv;
      if (piece.flat) {
        const x = unit(cross(abs(piece.flat[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], piece.flat)), y = cross(piece.flat, x);
        uv = points.map((p) => [dot(p, x), dot(p, y), 0]);
      } else {
        const [a, b, seam] = piece.roll, d = unit(sub(b, a)), s = unit(sub(seam, d.map((x) => x * dot(seam, d)))), t = cross(d, s);
        const angle = (p) => atan2(dot(sub(p, a), t), -dot(sub(p, a), s));
        const middle = angle(points.reduce((o, p) => add(o, p, 0.25), [0, 0, 0]));
        uv = points.map((p) => {
          let g = angle(p);
          while (g - middle > PI) g -= 2 * PI;
          while (middle - g > PI) g += 2 * PI;
          return [g * radius, dot(sub(p, a), d), abs(g) > PI || abs(middle) > PI - 0.5 && g * middle < 0 ? 1 : 0];
        });
      }
      const ids = q.map((v, k) => {
        const key = `${v},${Math.round(uv[k][0] / (radius || 1) / 3)}`;
        if (!index.has(key)) { index.set(key, start.length); start.push([uv[k][0], uv[k][1]]); }
        return index.get(key);
      });
      for (const c of [[0, 1, 2], [0, 2, 3]]) {
        // The triangle's true shape, laid flat.
        const [p, r, s] = c.map((k) => points[k]), e = sub(r, p), g = sub(s, p), long = hypot(...e) || 1e-9;
        const x = dot(e, g) / long;
        own.push({ v: c.map((k) => ids[k]), ref: [[0, 0], [long, 0], [x, sqrt(max(0, dot(g, g) - x * x))]], f, corners: c });
      }
    }
    const grow = FOLDED[name.replace(/_r$/, "")];
    if (grow) {
      const spot = [];
      for (const { q, points } of piece.faces) {
        const ids = q.map((v) => index.get(`${v},0`));
        ids.forEach((id, k) => { spot[id] = points[k]; });
      }
      const flat = flatten(spot, own.map((t) => t.v), piece.flat);
      start.forEach((p, i) => { p[0] = flat[i][0] * grow; p[1] = flat[i][1] * grow; });
    }
    // A layout that came out in mirror image is turned back before easing.
    const facing = own.reduce((sum, t) => { const [a, b, c] = t.v.map((v) => start[v]); return sum + (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }, 0);
    if (facing < 0) for (const p of start) p[0] = -p[0];
    // Ease: turn each true triangle to fit the layout, then let the corners meet halfway.
    let uv = start;
    // The front of the face is left as seen, and so is what is left round it.
    const face = name === "front" || (name === "body" && pieces.has("front"));
    for (let turn = 0; turn < (grow || face ? 0 : turns); turn += 1) {
      const sum = uv.map(() => [0, 0, 0]);
      for (const t of own) {
        let c = 0, s = 0;
        for (let i = 0; i < 3; i += 1) {
          const j = (i + 1) % 3, a = uv[t.v[i]], b = uv[t.v[j]];
          const x = t.ref[j][0] - t.ref[i][0], y = t.ref[j][1] - t.ref[i][1], u = b[0] - a[0], w = b[1] - a[1];
          c += x * u + y * w;
          s += x * w - y * u;
        }
        const k = hypot(c, s) || 1;
        c /= k; s /= k;
        for (let i = 0; i < 3; i += 1) {
          for (const j of [(i + 1) % 3, (i + 2) % 3]) {
            const x = t.ref[i][0] - t.ref[j][0], y = t.ref[i][1] - t.ref[j][1], o = sum[t.v[i]];
            o[0] += uv[t.v[j]][0] + c * x - s * y;
            o[1] += uv[t.v[j]][1] + s * x + c * y;
            o[2] += 1;
          }
        }
      }
      uv = uv.map((p, i) => (sum[i][2] ? [sum[i][0] / sum[i][2], sum[i][1] / sum[i][2]] : p));
    }
    const more = LOOKED_AT[name.replace(/_r$/, "")];
    if (more) uv = uv.map((p) => [p[0] * more, p[1] * more]);
    const low = [0, 1].map((k) => min(...uv.map((p) => p[k]))), high = [0, 1].map((k) => max(...uv.map((p) => p[k])));
    done.push({ name, uv: uv.map((p) => [p[0] - low[0], p[1] - low[1]]), own, w: high[0] - low[0], h: high[1] - low[1] });
  }
  // Pack in shelves, the tallest first, at the largest size that fits.
  for (const p of done) if (p.w > p.h) { p.uv = p.uv.map(([x, y]) => [y, p.w - x]); [p.w, p.h] = [p.h, p.w]; }
  done.sort((a, b) => b.h - a.h);
  const fits = (k) => {
    let x = border, y = border, tall = 0;
    for (const p of done) {
      if (x + p.w * k + border > 1) { x = border; y += tall + border; tall = 0; }
      p.at = [x, y];
      x += p.w * k + border;
      tall = max(tall, p.h * k);
      if (x > 1) return false;
    }
    return y + tall + border <= 1;
  };
  let low = 0.01, high = 4;
  for (let i = 0; i < 40; i += 1) { const k = (low + high) / 2; if (fits(k)) low = k; else high = k; }
  fits(low);
  const faceUv = quads.map(() => []);
  for (const p of done) {
    for (const t of p.own) {
      const flat = t.v.map((v) => [p.at[0] + p.uv[v][0] * low, p.at[1] + p.uv[v][1] * low]);
      tris.push({ flat, ref: t.ref, piece: p.name });
      t.corners.forEach((c, i) => { faceUv[t.f][c] = flat[i]; });
    }
  }
  return { faceUv, tris, pieces: done.length, scale: low };
}

/** Share of turned-over triangles, share of covered texels hit twice, and the spread of size. */
export function layoutHealth({ tris, scale }, size = 1024) {
  const area = ([a, b, c]) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
  const sign = tris.reduce((s, t) => s + area(t.flat), 0) > 0 ? 1 : -1;
  const hit = new Uint8Array(size * size), ratio = [];
  let turned = 0, covered = 0, twice = 0;
  for (const t of tris) {
    const a = area(t.flat) * sign, real = abs(area(t.ref)) * scale * scale;
    if (a < 0) turned += 1;
    if (real > 1e-12) ratio.push(abs(a) / real);
    const [p, q, r] = t.flat.map((v) => v.map((x) => x * size));
    const whole = area([p, q, r]);
    if (!whole) continue;
    for (let y = Math.floor(min(p[1], q[1], r[1])); y <= max(p[1], q[1], r[1]); y += 1) {
      for (let x = Math.floor(min(p[0], q[0], r[0])); x <= max(p[0], q[0], r[0]); x += 1) {
        const c = [x + 0.5, y + 0.5], u = area([c, q, r]) / whole, v = area([p, c, r]) / whole;
        if (u < 0.001 || v < 0.001 || u + v > 0.999 || x < 0 || y < 0 || x >= size || y >= size) continue;
        const k = y * size + x;
        if (hit[k] === 1) { twice += 1; hit[k] = 2; } else if (!hit[k]) { hit[k] = 1; covered += 1; }
      }
    }
  }
  ratio.sort((a, b) => a - b);
  return { turned: turned / tris.length, twice: twice / (covered || 1), filled: covered / (size * size), size5: ratio[Math.floor(ratio.length * 0.05)], size95: ratio[Math.floor(ratio.length * 0.95)] };
}
