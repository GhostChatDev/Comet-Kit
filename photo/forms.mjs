// From a studied picture and a plan (turned or puffed, how far, how open) to the parts and marks of a recipe.
import { fineEdge, LINEAR } from "./find.mjs";
import { draw, fewer } from "./curve.mjs";
import { labOf } from "./match.mjs";
import { bandOf, fillGlint, grow, leftOver, outlines, turnedInside } from "./shape.mjs";

// The paint that covers most of these dots.
function mainPaint(study, inIt) {
  const many = study.names.map(() => 0);
  study.paintAt.forEach((p, i) => { if (p >= 0 && inIt(i)) many[p] += 1; });
  return many.indexOf(Math.max(...many));
}

/** Forms first: the parts of the thing. `plan` = { form, pitch, open, flat, deep, off }. */
export function buildParts(study, plan) {
  const { thing: { mask, area }, frame } = study, { w, h, unit } = frame, off = plan.off ?? 0.45, parts = [];
  const puff = (dots, name) => {
    const lines = outlines(dots, frame, study.axis.ax, off, plan.calm);
    if (lines.length) parts.push({ name, form: "puff", lines, deep: plan.deep ?? 1, ...(plan.flat && plan.form !== "turn" ? { flat: plan.flat } : {}), paint: mainPaint(study, (i) => dots[i] > 0.5) });
  };
  if (plan.form !== "turn") { puff(study.soft, "body"); return { parts, pitch: 0, base: 0, holds: () => 0 }; }
  const { ax, half } = study.axis, turned = turnedInside(half, plan.pitch, (plan.far || 0) / unit, 50 / unit), { core, pieces } = leftOver(mask, frame, ax, turned.shown, area);
  const line = fewer(turned.body.map(([r, y]) => [r * unit, y * unit]), Math.max(0.3, off), { closed: false, reach: 3 }).map((p) => [+p[0].toFixed(2), +p[1].toFixed(2), ...(p[2] ? [1] : [])]);
  const top = line.at(-1), wall = Math.min(5, top[0] * 0.11);
  parts.push({ name: "body", form: "turn", x: 0, line, ...(plan.open ? { open: { wall: +wall.toFixed(2), floor: +Math.max(3, top[1] * 0.08).toFixed(2), lip: 0.45 } } : {}), paint: mainPaint(study, (i) => core[i]) });
  pieces.slice(0, 6).forEach(({ piece }, k) => {
    // A piece goes a little way into the body, so that the two are one solid; into a cup only as far as its wall.
    const into = Math.max(2, Math.round((plan.open ? wall * 0.75 : 5) / unit)), dots = grow(piece, w, h, into, (i) => core[i]);
    // Its free edge is as fine as that of the thing itself; where it goes into the body there is nothing to see.
    puff(Float32Array.from(dots, (v, i) => (v ? Math.max(study.soft[i], core[i]) : [1, -1, w, -w].some((d) => dots[i + d] && !core[i + d]) && !core[i] ? study.soft[i] : 0)), k ? `piece_${k + 1}` : "piece");
  });
  return { parts, pitch: plan.pitch, far: plan.far, base: +(turned.base * unit).toFixed(2), holds: (i) => pieces.findIndex((p) => p.piece[i]) + 1 };
}

/** The paint that is not the paint of its part, as marks with smooth outlines. */
export function buildMarks(study, made, off) {
  const { frame, wide, thing: { mask, area }, names } = study, { w, h } = frame, marks = [], ax = study.axis.ax;
  const baseAt = (i) => made.parts[Math.min(made.parts.length - 1, made.holds(i))].paint;
  names.forEach((name, paint) => {
    const own = new Uint8Array(w * h);
    let many = 0;
    for (let i = 0; i < w * h; i += 1) if (wide[i] === paint && (mask[i] ? baseAt(i) !== paint : baseAt(i) !== paint)) { own[i] = 1; many += mask[i]; }
    if (!many) return;
    // Outside the thing the paint goes on for a few dots only, so that no rim of another colour shows.
    const near = grow(mask, w, h, 4), seen = new Int32Array(w * h).fill(-1), list = [];
    for (let s = 0; s < w * h; s += 1) {
      if (!own[s] || !near[s] || seen[s] >= 0) continue;
      const piece = [s];
      seen[s] = list.length;
      for (let q = 0; q < piece.length; q += 1) for (const d of [1, -1, w, -w]) { const j = piece[q] + d; if (own[j] && near[j] && seen[j] < 0) { seen[j] = list.length; piece.push(j); } }
      list.push(piece);
    }
    list.forEach((piece) => {
      const inIt = piece.filter((i) => mask[i]), rim = inIt.filter((i) => [1, -1, w, -w].some((d) => !mask[i + d])).length;
      if (inIt.length < area * 0.0022) return;
      const raw = new Uint8Array(w * h), share = inIt.length / area, out = rim > 0.5 * Math.sqrt(inIt.length), body = made.parts[0];
      piece.forEach((i) => { raw[i] = 1; });
      const band = body.form === "turn" && out && bandOf(raw, mask, frame, ax, draw(body.line, false, 0.5), made);
      if (band) { marks.push({ name, colour: name, band, area: inIt.length }); return; }
      const inPiece = share < 0.03 && !out ? fillGlint(raw, mask, study.picture) : grow(grow(raw, w, h, 1, undefined, 0), w, h, 1, (i) => raw[i]); // no hairs on a big one
      // What is left of a paint next to its own band is only the front of the ring.
      if (body.form === "turn" && marks.some((b) => b.band && b.colour === name) && share < 0.02) return;
      const lines = outlines(fineEdge(study.picture, (i) => inPiece[i], (i) => mask[i] && inPiece[i] === raw[i]), frame, ax, off);
      if (lines.length) marks.push({ name, colour: name, lines, back: out, rise: out ? 0 : share < 0.03 ? 1.6 : 0.8, ...(!out && share < 0.03 && labOf(study.paints[paint])[0] < 30 ? { shine: 0.85 } : {}), glint: inPiece !== raw, area: inIt.length });
    });
  });
  // Bands that nearly meet do meet.
  const rings = marks.filter((m) => m.band).sort((a, b) => a.band[0] - b.band[0]);
  rings.forEach((m, k) => { const up = rings[k + 1]; if (up && up.band[0] - m.band[1] < 9) m.band[1] = up.band[0]; });
  // A small dark mark without a twin: is it as dark at the mirrored place? Then that is the other eye, whatever its zone was called.
  const middle = (m) => { const p = m.lines[0]; return [0, 1].map((k) => (Math.min(...p.map((q) => q[k])) + Math.max(...p.map((q) => q[k]))) / 2); };
  const light = ([x, v], reach, from = 0) => { // the mean light in a ring round a place
    let sum = 0, many = 0;
    for (let i = 0; i < w * h; i += 1) { const d = Math.hypot(((i % w) + 0.5 - ax) * frame.unit - x, (frame.low - Math.floor(i / w) - 0.5) * frame.unit - v); if (mask[i] && d <= reach && d >= from) { sum += LINEAR[study.picture.rgba[i * 4]] + LINEAR[study.picture.rgba[i * 4 + 1]] + LINEAR[study.picture.rgba[i * 4 + 2]]; many += 1; } }
    return many ? sum / many : 9;
  };
  for (const m of marks.filter((k) => k.lines && !k.back && k.shine && k.lines.length === 1)) {
    const [x, v] = middle(m), size = Math.sqrt(m.area) * frame.unit * 0.4, at = marks.filter((n) => n !== m && n.lines && !n.back && n.area < area * 0.03 && Math.hypot(middle(n)[0] + x, middle(n)[1] - v) < size * 1.5);
    if (Math.abs(x) < size * 1.2 || at.some((n) => n.colour === m.colour)) continue;
    const own = light([x, v], size), round = light([-x, v], size * 3.4, size * 2.2);
    if (own > round * 0.5 || light([-x, v], size) > (own + round) / 2) continue;
    at.forEach((n) => marks.splice(marks.indexOf(n), 1));
    marks.push({ ...m, lines: m.lines.map((l) => l.map(([a, b, ...sharp]) => [+(-a).toFixed(2), b, ...sharp]).reverse()) });
  }
  // Two small marks of one colour across from each other are a pair (eyes): the clearer one is drawn for both.
  const spot = (m) => { const p = m.lines[0]; return [0, 1].map((k) => (Math.min(...p.map((q) => q[k])) + Math.max(...p.map((q) => q[k]))) / 2); };
  const small = marks.filter((m) => m.lines && !m.back && m.area < area * 0.03);
  small.forEach((m, k) => small.slice(k + 1).forEach((n) => {
    const [a, b] = [spot(m), spot(n)];
    if (m.colour !== n.colour || Math.abs(a[0] + b[0]) > 3 || Math.abs(a[0]) < 2 || Math.abs(a[1] - b[1]) > 3 || Math.max(m.area, n.area) > 2 * Math.min(m.area, n.area)) return;
    const [good, poor, to] = m.glint && !n.glint ? [n, m, a] : [m, n, b], from = spot(good);
    poor.lines = good.lines.map((l) => l.map(([x, v, ...sharp]) => [+(to[0] - (x - from[0])).toFixed(2), +(v + to[1] - from[1]).toFixed(2), ...sharp]).reverse());
  }));
  return marks.sort((a, b) => b.area - a.area).slice(0, 40).map(({ area: _, glint, ...m }, k) => ({ ...m, name: `mark_${k + 1}` }));
}

// The outline cannot show how far a thin stem goes down behind the rim of its foot, but its paint does.
export function standOn(parts, stands = [], marks = []) {
  const [body] = parts;
  for (const [r, y] of stands) {
    const i = body.line.findIndex((p, k) => k && p[0] < r * 1.35 && body.line[k - 1][0] > r * 1.35);
    if (i < 1 || Math.abs(body.line[i][1] - y) > 9 || y >= body.line[i][1]) continue;
    for (const { band } of marks) band?.forEach((v, k) => { if (Math.abs(v - body.line[i][1]) < 1.5) band[k] = +(y + 0.1).toFixed(2); });
    body.line = [...body.line.slice(0, i).map((p) => [p[0], Math.min(p[1], y), ...p.slice(2)]), [body.line[i][0], +(y + 0.05).toFixed(2), 1], ...body.line.slice(i + 1)];
  }
  return parts;
}
