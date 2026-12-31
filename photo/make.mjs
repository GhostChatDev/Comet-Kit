// One picture in, one of our own recipes out, made better in rounds. A change stays only when the measured match goes up.
import { smaller } from "./read.mjs";
import { netsOf } from "./solid.mjs";
import { finePaint, hexOf, paintOf, rgbOf, seenFrom } from "./look.mjs";
import { lightOf } from "./light.mjs";
import { sculpt } from "./bumps.mjs";
import { lit, matchOf } from "./match.mjs";
import { depthOn, fitDepth, swell } from "./depth.mjs";
import { findPhotoProblems } from "./check.mjs";
import { leap, nudge } from "./polish.mjs";
import { axisOf, withoutPieces, leftOver, outlines, pitchOf, turnedInside } from "./shape.mjs";
import { studyPicture } from "./study.mjs";
import { buildParts, buildMarks, standOn } from "./forms.mjs";

/** Draws a recipe from the camera of the picture and measures it: { score, light, seen, ours, paints }. */
export function measure(study, recipe, near) {
  const { picture, thing, frame, axis } = study, keys = Object.keys(recipe.palette), paint = paintOf(recipe), nets = netsOf(recipe, { rise: paint.rise, like: near?.like });
  const place = { w: frame.w, h: frame.h, scale: 1 / frame.unit, x0: -axis.ax * frame.unit, v1: frame.low * frame.unit }, seen = seenFrom(recipe, nets, paint, place);
  const zoneOf = (n, mark) => keys.indexOf(mark ? recipe.marks[mark - 1].colour : recipe.parts[n].colour);
  seen.zone = Int32Array.from(seen.net, (n, i) => (n < 0 ? 0 : zoneOf(n, seen.mark[i])));
  const light = lightOf(picture, seen, thing, keys.length, recipe, nets, near), paints = keys.map((k, i) => light.paints[i] || rgbOf(recipe.palette[k]));
  const ours = lit(seen, light, paints, finePaint(recipe, nets, paint, place, zoneOf, seen), study.wall);
  const score = near?.paints ? null : matchOf(picture, thing, ours);
  // With a depth picture a change is worth more when it also agrees with that; the match itself stays what it is.
  const agree = score && study.depth ? fitDepth(study.depth, seen, study.depth.scale).like : 0;
  return { score, agree, worth: score ? score.total + 6 * agree : 0, light, seen, ours, paints, nets };
}

/** A made thing such as a lantern: the same left and right, standing on a wide flat base, with sharp steps. */
function builtRound(mask, { w, top, low }, ax) {
  let dots = 0, matched = 0;
  const wide = [];
  for (let y = top; y < low; y += 1) {
    let n = 0;
    for (let x = 0; x < w; x += 1) {
      if (!mask[y * w + x]) continue;
      n += 1;
      const other = Math.floor(2 * ax - x - 0.5);
      if (mask[y * w + other] || mask[y * w + other + 1]) matched += 1;
    }
    dots += n;
    wide.push(n);
  }
  const most = Math.max(...wide), foot = low - 1 - Math.max(1, Math.round((low - top) * 0.02));
  let runs = 0;
  for (let x = 0; x < w; x += 1) if (mask[foot * w + x] && !mask[foot * w + x - 1]) runs += 1;
  const gap = Math.max(2, Math.round((low - top) * 0.015)), steps = wide.some((n, i) => i >= gap && Math.min(n, wide[i - gap]) > most * 0.3 && Math.abs(n - wide[i - gap]) > most * 0.18);
  return matched > dots * 0.97 && runs === 1 && wide[foot - top] > most * 0.45 && steps;
}

/** Picture -> { recipe, score, rounds, study }. `hint` = { form: turn | puff | flat, open, holes, deep, depth, name }. */
export function makeFromPicture(full, hint = {}) {
  const study = studyPicture(full, hint), { thing, frame } = study;
  if (hint.depth) study.depth = depthOn(hint.depth, study);
  study.axis = axisOf(study.soft, frame);
  const pitch = pitchOf(study.axis.half), turned = turnedInside(study.axis.half, pitch), rest = turned && leftOver(thing.mask, frame, study.axis.ax, turned.shown, thing.area);
  // Turned: something stands on the axis at every height, and what the turned body leaves over are clear pieces, not a misfit.
  const plain = Boolean(rest) && study.axis.empty < 0.02 && rest.crumbs < 0.035 && rest.pieces.length <= 4 && rest.pieces.every((p) => p.hold < 1.15) && rest.pieces.reduce((s, p) => s + p.size, 0) < thing.area * 0.35;
  const round = plain || (Boolean(rest) && study.axis.empty < 0.2 && rest.crumbs < 0.035 && builtRound(thing.mask, frame, study.axis.ax));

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
    const next = { ...plan, ...change }, recipe = recipeOf(next), got = measure(study, recipe, fresh ? null : best?.light.lamp), kept = !best || got.worth > best.worth + least;
    rounds.push({ round: rounds.length + 1, change: what, match: got.score.total, kept });
    if (kept) { plan = next; best = { recipe, ...got }; }
    return { plan: next, recipe, ...got };
  };
  const finals = {}; // of a turned thing: the best closed one and the best open one, as a plan
  const first = attempt(plan.form === "turn" ? "turned round its axis" : "blown up from its outline", {});
  if (plan.form === "turn") {
    // How far away and how far above the camera is belong together, and so does whether one looks into the thing.
    const enter = (got) => { const kind = `${got.plan.open ? "open" : "closed"}, camera ${got.plan.far && got.plan.far < 700 ? "near" : "far"}`; if (!finals[kind] || got.worth > finals[kind].worth) finals[kind] = got; };
    enter(first);
    for (const far of [1500, 600, 420]) {
      const seen = pitchOf(study.axis.half, far / frame.unit, 50 / frame.unit), where = `camera ${far / 100} heights away`;
      // The outline gives the steepest view; a soft foot hides some of it, so a steeper one is tried too.
      for (const lean of [seen, seen + 4, seen + 8]) {
        enter(attempt(`${where}, ${lean} degrees above`, { far, pitch: lean, open: hint.open }, 0.05, true));
        if (hint.open === undefined && lean > 4) enter(attempt(`${where}, ${lean} degrees above, open at the top`, { far, pitch: lean, open: true }, 0.05, true));
      }
    }
  } else if (!hint.form && !study.drawn) {
    // A soft form in the light of a lamp has a bright and a dark side. Where hardly any lamp is found, there is none: a board.
    const soft = first, flat = attempt("flat like a board", { flat: 12 }, 0.5, true);
    // A depth picture sees that directly: a board does not swell.
    const swells = study.depth ? swell(study.depth, soft.seen, frame.w) : 0;
    if (swells < -0.4) throw new Error("the depth picture seems to be the wrong way round; near things must be bright in it");
    const board = study.depth ? swells < 0.3 : soft.light.lamp.strength[2] < 0.3 && flat.worth > soft.worth - 4;
    if (board) { plan = flat.plan; best = flat; rounds.at(-1).kept = true; }
  }
  const refine = () => {
    attempt("finer outlines", { off: 0.45 });
    attempt("still finer outlines", { off: 0.28 });
    attempt("the finest outlines", { off: 0.16 });
    attempt("outlines less evened out", { off: 0.16, calm: 3 });
  };
  if (plan.form !== "turn") { refine(); attempt("outlines as they are", { off: 0.12, calm: 1 }); }
  if (study.depth && plan.form === "puff" && !plan.flat) {
    // One scale for the whole depth picture: the one that suits the cushion best.
    const free = fitDepth(study.depth, best.seen);
    study.depth.scale = Math.max(free.scale, 0);
  }
  let trust;
  const mend = (what, recipe, light = {}) => {
    const got = measure(study, recipe, { ...best.light.lamp, trust, ...light }), kept = got.worth > best.worth + 0.05;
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
      const lamp = { ...still, paints: best.paints }, tries = leap(study, best.recipe, (r) => measure(study, r, lamp).ours, valid).map((r) => [measure(study, r, still).worth, r]).sort((a, b) => b[0] - a[0]);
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
      field = field.sort((a, b) => b.best.worth - a.best.worth).slice(0, Math.ceil(field.length / 2));
    }
    best = field[0].best;
    soften();
    rounds.push({ round: rounds.length + 1, change: `the winner: ${field[0].kind}`, match: best.score.total, kept: true });
    leaps(4);
    const still = { ...best.light.lamp, still: true, trust, like: best.nets }, start = measure(study, best.recipe, still).worth;
    const last = nudge(best.recipe, start, (r) => measure(study, r, still).worth, (r) => !findPhotoProblems(r).length, 90);
    if (last.kept) mend(`${last.kept} of ${last.tried} small nudges`, last.recipe);
  }   else if (!body.flat && !study.drawn) {
    for (const [what, gap, stiff] of [["broad lumps from the shade", 22, 0.03], ["big bumps", 13, 0.03], ["and again", 13, 0.03], ["smaller bumps", 7.5, 0.024], ["and again", 7.5, 0.024], ["fine bumps", 4.6, 0.015], ["and again", 4.6, 0.015], ["the finest bumps", 3.4, 0.015], ["once more from big", 13, 0.03], ["to small", 7.5, 0.024], ["to fine", 4.6, 0.015], ["to finest", 3.4, 0.015], ["the last touch", 2.7, 0.012], ["a hair more", 2.7, 0.009]]) {
      if (what === "smaller bumps" || what === "once more from big") soften();
      const from = best;
      for (const share of [1, 0.55]) {
        const recipe = structuredClone(from.recipe);
        recipe.parts[0].bumps = sculpt(study, from.recipe, from, { gap, stiff, share, smooth: 6, depth: study.depth && gap > 7 ? { ...study.depth, ...fitDepth(study.depth, from.seen, study.depth.scale) } : null });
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
