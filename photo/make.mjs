// One picture in, one of our own recipes out, made better in rounds. A change stays only when the measured match goes up.
import { cropped, smaller } from "./read.mjs";
import { findThing, fineEdge, LINEAR, rimDistance, spread } from "./find.mjs";
import { findZones } from "./zones.mjs";
import { draw, fewer } from "./curve.mjs";
import { netsOf } from "./solid.mjs";
import { finePaint, hexOf, paintOf, rgbOf, seenFrom } from "./look.mjs";
import { sculpt } from "./bumps.mjs";
import { lightOf } from "./light.mjs";
import { labOf, lit, matchOf } from "./match.mjs";
import { findPhotoProblems } from "./check.mjs";
import { leap, nudge } from "./polish.mjs";
import { axisOf, bandOf, fillGlint, frameOf, withoutPieces, grow, leftOver, outlines, pitchOf, turnedInside } from "./shape.mjs";

const SIDE = 240; // the longest side of the picture we measure on
const NAMES = { black: "#1c1c20", grey: "#8b8f94", white: "#f2f0ea", red: "#c23a2c", orange: "#e08a3c", yellow: "#e8c547", green: "#5c9a3e", teal: "#1f8f8f", blue: "#3f76b8",
  purple: "#7d5ba6", pink: "#e59bb0", brown: "#7a5230", cream: "#f0dcb0", dark_brown: "#40281a", dark_green: "#28491f", dark_blue: "#1f2f55" };

const apart = (a, b) => { const p = labOf(a), q = labOf(b); return Math.hypot(...p.map((v, i) => v - q[i])); };
function nameOf(rgb, taken) {
  const [near] = Object.entries(NAMES).map(([n, hex]) => [n, apart(rgb, rgbOf(hex))]).sort((a, b) => a[1] - b[1])[0];
  let name = near;
  for (let k = 2; taken[name]; k += 1) name = `${near}_${k}`;
  return name;
}

/** What the picture shows, worked out once. */
export function studyPicture(full, { holes } = {}) {
  // Look once for the place of the thing, then again closer, so that it fills the dots we measure on.
  const far = smaller(full, SIDE), spot = findThing(far, holes), box = frameOf(spot.mask, far.width, far.height), k = full.width / far.width;
  const room = Math.max(box.low - box.top, box.right - box.left) * 0.1 + 3;
  const cut = [box.left - room, box.top - room, box.right + room, box.low + room].map((v, i) => Math.round(Math.max(0, Math.min(i % 2 ? full.height : full.width, v * k))));
  let picture = smaller(cropped(full, cut), SIDE), thing;
  try { thing = findThing(picture, holes); } catch { picture = far; thing = spot; } // no wall left round it: stay with the first look
  if (Math.abs(thing.area / (picture.width * picture.height) / (spot.area / ((cut[2] - cut[0]) * (cut[3] - cut[1]) / k / k)) - 1) > 0.15) { picture = far; thing = spot; }
  // A dot counts as the thing when more than half of it is, and that much is known from its colour.
  const soft = fineEdge(picture, (i) => thing.mask[i], () => 1), mask = Uint8Array.from(soft, (v) => (v > 0.5 ? 1 : 0));
  thing = { ...thing, mask, area: mask.reduce((a, b) => a + b, 0) };
  const zones = findZones(picture, thing), frame = frameOf(thing.mask, picture.width, picture.height);
  const { width: w, height: h, rgba } = picture;
  // One paint can lie in many places (two eyes): zones with nearly the same colour share it. The brighter half counts, that is the lit side.
  const lights = zones.list.map(() => []);
  for (let i = 0; i < w * h; i += 1) if (zones.of[i] >= 0) lights[zones.of[i]].push(i);
  const main = [0, 1, 2].map((c) => lights[0].reduce((s, i) => s + rgba[i * 4 + c], 0) / lights[0].length);
  lights.forEach((list, k) => { const own = list.filter((i) => zones.sure[i]); if (own.length > list.length * 0.25) { lights[k] = own; return; }
    // A small one is mostly edge: the half of its dots least like the main paint is the paint itself.
    const far = (i) => Math.hypot(...[0, 1, 2].map((c) => rgba[i * 4 + c] - main[c]));
    lights[k] = list.slice().sort((a, b) => far(b) - far(a)).slice(0, Math.ceil(list.length / 2));
  });
  const mean = lights.map((list) => {
    const rgb = (i) => rgbOf(`#${[0, 1, 2].map((k) => rgba[i * 4 + k].toString(16).padStart(2, "0")).join("")}`);
    const bright = list.map((i) => [rgba[i * 4] + rgba[i * 4 + 1] * 2 + rgba[i * 4 + 2], i]).sort((a, b) => b[0] - a[0]).slice(0, Math.ceil(list.length / 2));
    return [0, 1, 2].map((k) => bright.reduce((s, [, i]) => s + rgb(i)[k], 0) / bright.length);
  });
  const paints = [], paintOfZone = mean.map((rgb) => {
    const tint = (c) => { const s = c[0] + c[1] + c[2] + 0.06; return [(c[0] + 0.02) / s, (c[1] + 0.02) / s, Math.log(s)]; }, a = tint(rgb);
    const [best, k] = paints.map((p, i) => { const b = tint(p); return [Math.hypot((a[0] - b[0]) / 0.05, (a[1] - b[1]) / 0.05, (a[2] - b[2]) / 0.7), i]; }).sort((p, q) => p[0] - q[0])[0] || [9];
    return best < 1 ? k : paints.push(rgb) - 1;
  });
  const palette = {}, names = paints.map((rgb) => { const n = nameOf(rgb, palette); palette[n] = hexOf(rgb); return n; });
  const paintAt = dropInk(Int32Array.from(zones.of, (z) => (z < 0 ? -1 : paintOfZone[z])), paints, mask, w, h);
  // On white paper and without any shade it is a drawing: its light says nothing about its form.
  const drawn = thing.paper && shadeOf(picture, paintAt, mask) < 2.5;
  // What is behind the thing, also under its rim: each dot of it takes the nearest sure dot of the wall.
  const behind = spread(Int32Array.from(soft, (v, i) => (v === 0 && !mask[i] ? i : -1)), w, h), wall = Float32Array.from({ length: w * h * 3 }, (_, i) => LINEAR[rgba[behind[Math.floor(i / 3)] * 4 + (i % 3)]]);
  return { wideMask: grow(mask, w, h, 2), cut, wall, drawn, grain: grainOf(picture, thing, frame.unit), picture, thing, soft, frame, paints, palette, names, paintAt, wide: spread(Int32Array.from(paintAt), w, h) };
}

// How much the light changes inside one paint, in steps of lightness (the middle half of the dots).
function shadeOf({ rgba }, paintAt, mask) {
  const lists = [];
  for (let i = 0; i < mask.length; i += 1) if (mask[i]) (lists[paintAt[i]] ||= []).push(labOf([0, 1, 2].map((k) => LINEAR[rgba[i * 4 + k]]))[0]);
  const main = lists.filter(Boolean).sort((a, b) => b.length - a.length)[0].sort((a, b) => a - b);
  return main[Math.floor(main.length * 0.75)] - main[Math.floor(main.length * 0.25)];
}

// A drawing has an ink line round it. The line is not paint of the thing: its dots take the paint next to them.
function dropInk(paintAt, paints, mask, w, h) {
  const deep = rimDistance(mask.map((v) => 1 - v), w, h), rim = paintAt.map((p, i) => (mask[i] && deep[i] === 2 ? p : -1)).filter((p) => p >= 0).length;
  paints.forEach((rgb, p) => {
    let near = 0, all = 0, own = 0;
    paintAt.forEach((q, i) => { if (q !== p) return; all += 1; near += deep[i] <= 6; own += deep[i] === 2; });
    if (labOf(rgb)[0] > 32 || near < all * 0.75 || own < rim * 0.25) return;
    paintAt.forEach((q, i) => { if (q === p && deep[i] <= 6) paintAt[i] = -1; });
  });
  return spread(paintAt, w, h, mask);
}

// Rough or smooth? The small ups and downs of light on the thing, less those of the plain wall (the grain of the camera).
function grainOf({ width: w, height: h, rgba }, { mask, clear }, unit) {
  const sum = [[], []], lum = (i) => labOf([0, 1, 2].map((k) => LINEAR[rgba[i * 4 + k]]))[0];
  for (let y = 4; y < h - 4; y += 2) for (let x = 4; x < w - 4; x += 2) {
    const i = y * w + x, near = [2, -2, 2 * w, -2 * w];
    if ([4, -4, 4 * w, -4 * w].some((d) => mask[i + d] !== mask[i])) continue;
    sum[mask[i]].push(Math.abs(lum(i) - near.reduce((s, d) => s + lum(i + d), 0) / 4));
  }
  const [wall, own] = sum.map((l) => (l.length ? l.sort((a, b) => a - b)[l.length >> 1] : 0)), rough = Math.sqrt(Math.max(0, own ** 2 - (clear ? 0 : wall ** 2)));
  return rough > 1.2 ? { grain: { size: +(4 * unit).toFixed(2), depth: +Math.min(1.2, rough * 0.12).toFixed(2) } } : {};
}

// The paint that covers most of these dots.
function mainPaint(study, inIt) {
  const many = study.names.map(() => 0);
  study.paintAt.forEach((p, i) => { if (p >= 0 && inIt(i)) many[p] += 1; });
  return many.indexOf(Math.max(...many));
}

/** Forms first: the parts of the thing. `plan` = { form, pitch, open, flat, deep, off }. */
function buildParts(study, plan) {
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
function buildMarks(study, made, off) {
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
function standOn(parts, stands = [], marks = []) {
  const [body] = parts;
  for (const [r, y] of stands) {
    const i = body.line.findIndex((p, k) => k && p[0] < r * 1.35 && body.line[k - 1][0] > r * 1.35);
    if (i < 1 || Math.abs(body.line[i][1] - y) > 9 || y >= body.line[i][1]) continue;
    for (const { band } of marks) band?.forEach((v, k) => { if (Math.abs(v - body.line[i][1]) < 1.5) band[k] = +(y + 0.1).toFixed(2); });
    body.line = [...body.line.slice(0, i).map((p) => [p[0], Math.min(p[1], y), ...p.slice(2)]), [body.line[i][0], +(y + 0.05).toFixed(2), 1], ...body.line.slice(i + 1)];
  }
  return parts;
}

/** Draws a recipe from the camera of the picture and measures it: { score, light, seen, ours, paints }. */
export function measure(study, recipe, near) {
  const { picture, thing, frame, axis } = study, keys = Object.keys(recipe.palette), paint = paintOf(recipe), nets = netsOf(recipe, { rise: paint.rise, like: near?.like });
  const place = { w: frame.w, h: frame.h, scale: 1 / frame.unit, x0: -axis.ax * frame.unit, v1: frame.low * frame.unit }, seen = seenFrom(recipe, nets, paint, place);
  const zoneOf = (n, mark) => keys.indexOf(mark ? recipe.marks[mark - 1].colour : recipe.parts[n].colour);
  seen.zone = Int32Array.from(seen.net, (n, i) => (n < 0 ? 0 : zoneOf(n, seen.mark[i])));
  const light = lightOf(picture, seen, thing, keys.length, recipe, nets, near), paints = keys.map((k, i) => light.paints[i] || rgbOf(recipe.palette[k]));
  const ours = lit(seen, light, paints, finePaint(recipe, nets, paint, place, zoneOf, seen), study.wall);
  return { score: near?.paints ? null : matchOf(picture, thing, ours), light, seen, ours, paints, nets };
}

/** Picture -> { recipe, score, rounds, study }. `hint` = { form: turn | puff | flat, open, holes, deep, name }. */
export function makeFromPicture(full, hint = {}) {
  const study = studyPicture(full, hint), { thing, frame } = study;
  study.axis = axisOf(study.soft, frame);
  const pitch = pitchOf(study.axis.half), turned = turnedInside(study.axis.half, pitch), rest = turned && leftOver(thing.mask, frame, study.axis.ax, turned.shown, thing.area);
  // Turned: something stands on the axis at every height, and what the turned body leaves over are clear pieces, not a misfit.
  const round = Boolean(rest) && study.axis.empty < 0.02 && rest.crumbs < 0.035 && rest.pieces.length <= 4 && rest.pieces.every((p) => p.hold < 1.15) && rest.pieces.reduce((s, p) => s + p.size, 0) < thing.area * 0.35;

  if (round) study.axis.half = withoutPieces(study.axis, rest.pieces, frame);
  let plan = { form: hint.form === "turn" || (!hint.form && round) ? "turn" : "puff", pitch, off: 0.8, ...(hint.form === "flat" ? { flat: 12 } : {}), ...(hint.deep || study.drawn ? { deep: hint.deep || 0.7 } : {}), ...(hint.open ? { open: true } : {}) };
  if (plan.form === "turn" && !turned) throw new Error("this outline cannot be turned round an axis; leave the form out");
  const recipeOf = (p) => {
    const made = buildParts(study, p), marks = buildMarks(study, made, Math.min(p.off, 0.45));
    return { kind: "photo", name: hint.name || "thing", pitch: made.pitch, base: made.base, ...(made.far ? { far: made.far } : {}), palette: { ...study.palette }, parts: standOn(made.parts, made.stands, marks).map(({ paint, ...part }) => ({ ...part, colour: study.names[paint] })), marks, ...study.grain };
  };
  const rounds = [];
  let best = null;
  const attempt = (what, change, least = 0.05, fresh = false) => {
    const next = { ...plan, ...change }, recipe = recipeOf(next), got = measure(study, recipe, fresh ? null : best?.light.lamp), kept = !best || got.score.total > best.score.total + least;
    rounds.push({ round: rounds.length + 1, change: what, match: got.score.total, kept });
    if (kept) { plan = next; best = { recipe, ...got }; }
    return { plan: next, recipe, ...got };
  };
  const finals = {}; // of a turned thing: the best closed one and the best open one, as a plan
  const first = attempt(plan.form === "turn" ? "turned round its axis" : "blown up from its outline", {});
  if (plan.form === "turn") {
    // How far away and how far above the camera is belong together, and so does whether one looks into the thing.
    const enter = (got) => { const kind = `${got.plan.open ? "open" : "closed"}, camera ${got.plan.far && got.plan.far < 700 ? "near" : "far"}`; if (!finals[kind] || got.score.total > finals[kind].score.total) finals[kind] = got; };
    enter(first);
    for (const far of [1500, 600, 420]) {
      const seen = pitchOf(study.axis.half, far / frame.unit, 50 / frame.unit), where = `camera ${far / 100} heights away`;
      // The outline gives the steepest view; a soft foot hides some of it, so a steeper one is tried too.
      for (const lean of [seen, seen + 4, seen + 8]) {
        enter(attempt(`${where}, ${lean} degrees above`, { far, pitch: lean, open: hint.open }, 0.05, true));
        if (hint.open === undefined && lean > 4) enter(attempt(`${where}, ${lean} degrees above, open at the top`, { far, pitch: lean, open: true }, 0.05, true));
      }
    }
  } else if (!hint.form && !study.drawn) attempt("flat like a board", { flat: 12 }, 0.5);
  const refine = () => {
    attempt("finer outlines", { off: 0.45 });
    attempt("still finer outlines", { off: 0.28 });
    attempt("the finest outlines", { off: 0.16 });
    attempt("outlines less evened out", { off: 0.16, calm: 3 });
  };
  if (plan.form !== "turn") { refine(); attempt("outlines as they are", { off: 0.12, calm: 1 }); }
  let trust;
  const mend = (what, recipe, light = {}) => {
    const got = measure(study, recipe, { ...best.light.lamp, trust, ...light }), kept = got.score.total > best.score.total + 0.05;
    rounds.push({ round: rounds.length + 1, change: what, match: got.score.total, kept });
    if (kept) best = { recipe, ...got };
    return kept;
  };
  // A big lamp makes soft shadows. How big it was is tried, like all the rest.
  const soften = () => { for (const wide of [1, 2, 3.5]) if (wide !== best.light.lamp.wide) mend(wide > 1 ? `a lamp ${wide} times as wide` : "a small lamp", best.recipe, { wide }); };
  const leaps = (most) => {
    best.recipe.parts.forEach((p, n) => { if (n && p.form === "puff") p.z ??= 0; });
    for (let k = 0; k < most; k += 1) {
      const still = { ...best.light.lamp, still: true, trust, like: best.nets }, valid = (r) => !findPhotoProblems(r).length;
      const lamp = { ...still, paints: best.paints }, tries = leap(study, best.recipe, (r) => measure(study, r, lamp).ours, valid).map((r) => [measure(study, r, still).score.total, r]).sort((a, b) => b[0] - a[0]);
      if (!tries.length || !mend("all numbers solved together", tries[0][1])) break;
    }
  };
  const body = best.recipe.parts[0];
  if (body.form === "turn") {
    trust = 0.45; // bright spots are glints here, not mistakes
    // Open or closed, near or far is only plain to see once each has its exact numbers. So they compete: all get a
    // little work, the better half gets more, and the winner the most.
    let field = Object.entries(finals).map(([kind, final]) => { best = final; plan = final.plan; refine(); return { kind, best }; });
    for (const work of [1, 2]) {
      for (const one of field) { best = one.best; leaps(work); one.best = best; }
      field = field.sort((a, b) => b.best.score.total - a.best.score.total).slice(0, Math.ceil(field.length / 2));
    }
    best = field[0].best;
    soften();
    rounds.push({ round: rounds.length + 1, change: `the winner: ${field[0].kind}`, match: best.score.total, kept: true });
    leaps(4);
    const still = { ...best.light.lamp, still: true, trust, like: best.nets }, start = measure(study, best.recipe, still).score.total;
    const last = nudge(best.recipe, start, (r) => measure(study, r, still).score.total, (r) => !findPhotoProblems(r).length, 90);
    if (last.kept) mend(`${last.kept} of ${last.tried} small nudges`, last.recipe);
  }   else if (!body.flat && !study.drawn) {
    for (const [what, gap, stiff] of [["broad lumps from the shade", 22, 0.01], ["big bumps", 13, 0.01], ["and again", 13, 0.01], ["smaller bumps", 7.5, 0.008], ["and again", 7.5, 0.008], ["fine bumps", 4.6, 0.005], ["and again", 4.6, 0.005], ["the finest bumps", 3.4, 0.005], ["once more from big", 13, 0.01], ["to small", 7.5, 0.008], ["to fine", 4.6, 0.005], ["to finest", 3.4, 0.005], ["the last touch", 2.7, 0.004], ["a hair more", 2.7, 0.003]]) {
      if (what === "smaller bumps" || what === "once more from big") soften();
      const from = best;
      for (const share of [1, 0.55]) {
        const recipe = structuredClone(from.recipe);
        recipe.parts[0].bumps = sculpt(study, from.recipe, from, { gap, stiff, share });
        if (recipe.parts[0].bumps.length <= 1200) mend(share < 1 ? `${what}, gently` : what, recipe);
      }
    }
    leaps(1);
  }
  // The paints as they are in full light, now that the light is known.
  Object.keys(best.recipe.palette).forEach((k, i) => { best.recipe.palette[k] = hexOf(best.paints[i]); });
  const used = new Set([...best.recipe.parts, ...best.recipe.marks].map((p) => p.colour));
  for (const k of Object.keys(best.recipe.palette)) if (!used.has(k)) delete best.recipe.palette[k];
  return { ...best, ...measure(study, best.recipe, { ...best.light.lamp, trust }), rounds, study };
}

/** The match of a recipe, such as one mended by hand, with a picture. */
export function measureRecipe(full, recipe) {
  const study = studyPicture(full), colours = [...recipe.parts, ...(recipe.marks || [])].map((p) => p.colour);
  study.axis = axisOf(study.soft, study.frame);
  // Colours may be written straight into a part; the measure wants every one by name.
  return measure(study, { ...recipe, palette: { ...Object.fromEntries(colours.map((c) => [c, c])), ...recipe.palette } }).score;
}
