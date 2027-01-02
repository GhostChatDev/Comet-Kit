// One drawing for each kind of part that words.mjs knows. `w` holds what was said (millimetres);
// `t.size(said, guess, name)` takes what was said or a guess, and remembers that it was a guess.
// Every important size is a named param, so a part can be changed later without drawing it again.
const { max, min, round, floor, ceil } = Math;

/** Rows of screw holes on a flat, `inset` from its edges: 1 in the middle, 2 at the ends, 4 in the corners. */
function pattern(count, long, wide, d, head = d) {
  // The screw's head needs its room as well as the hole.
  d = max(d, head);
  const inset = max(d / 2 + 2, min(long, wide) * 0.14), X = long - 2 * inset, Y = wide - 2 * inset;
  if (X < 0 || Y < -0.01 && wide < d + 2.4) return null;
  if (count === 1) return { count: [1, 1], step: [0, 0], at: [0, 0] };
  const rows = count % 2 === 0 && count >= 4 && Y > d + 2 ? 2 : 1, cols = count / rows;
  const step = cols > 1 ? X / (cols - 1) : 0;
  if (cols > 1 && step < d + 1.5) return null;
  return { count: [cols, rows], step: [step, rows === 2 ? Y : 0], at: [-X / 2, rows === 2 ? -Y / 2 : 0] };
}
const r2 = (v) => Number(v.toFixed(3));
const tight = (count, d) => ({ problem: `${count} holes of ${d} mm do not fit there: use fewer or smaller holes, or a bigger part.` });
const holeOf = (w, t, count) => { const d = w.holeSize ?? t.screw[0]; if (count && !t.saidScrew) t.guess("holes for M4 screws"); return { d, sink: w.countersink ? { countersink: r2(w.holeSize ? w.holeSize * 2 : t.screw[1]) } : {} }; };
const flat = (name, shape, at, p) => ({ name, shape: "hole", ...shape, at, grid: { count: p.count, step: p.step.map(r2) } });

export const KINDS = {
  plate(w, t) {
    const [a, b, c] = w.sizes || [], long = t.size(a ?? w.long ?? w.main, 80, "long"), wide = t.size(b ?? w.wide, long * 0.6, "wide"), thick = t.size(c ?? w.thick, 4, "thick"), count = w.holes ?? 0, { d, sink } = count ? holeOf(w, t, count) : { d: 0, sink: {} };
    if (w.corner > min(long, wide) / 2) return { problem: `A corner radius of ${w.corner} mm is too big for a plate ${long} x ${wide} mm.` };
    const parts = [{ name: "plate", shape: "box", size: ["long", "wide", "thick"], ...(w.corner || w.round ? { round: w.corner ?? r2(min(long, wide) * 0.08) } : {}) }];
    if (w.bore) parts.push({ name: "middle_hole", shape: "hole", d: "bore", at: [0, 0, "thick"] });
    if (count) { const p = pattern(count, long, wide, d, sink.countersink); if (!p) return tight(count, d); parts.push(flat("screws", { d: "screw", ...sink }, [r2(p.at[0]), r2(p.at[1]), "thick"], p)); }
    return { params: { long, wide, thick, ...(count ? { screw: d } : {}), ...(w.bore ? { bore: w.bore } : {}) }, parts };
  },
  bracket(w, t) {
    // Said as wide x leg x thick, like a piece of angle; a height of its own when it is given.
    const [a, b, c] = w.sizes || [], wide = t.size(a ?? w.wide ?? w.main, 40, "wide"), leg = t.size(b ?? w.deep ?? w.long, max(30, wide * 0.7), "leg"), thick = t.size(c ?? w.thick, 4, "thick"), high = w.high ?? leg;
    if (thick * 3 > min(leg, high)) return { problem: `A ${thick} mm thick bracket needs legs of ${thick * 3} mm or more.` };
    const count = w.holes ?? 4, rib = w.rib ? max(2.4, min(5, thick)) : 0, { d, sink } = holeOf(w, t, count), low = ceil(count / 2), up = floor(count / 2), free = wide - 2 * rib;
    if (w.holes === undefined) t.guess("4 holes, 2 in each leg");
    const parts = [
      { name: "foot", shape: "box", size: ["wide", "leg", "thick"], ...(w.round ? { round: 3 } : {}) },
      { name: "wall", shape: "box", size: ["wide", "thick", "high"], at: [0, "leg/2-thick/2", 0] }];
    if (rib) parts.push({ name: "ribs", shape: "extrude", points: [[0, 0], [r2(-(high - thick) * 0.8), 0], [0, r2(-(leg - thick) * 0.8)]], h: rib, turn: [0, 90, 0], at: [r2(wide / 2 - rib), "leg/2-thick+0.05", "thick-0.05"], mirror: "x" });
    for (const [n, name, tall] of [[low, "foot_screws", leg - thick], [up, "wall_screws", high - thick]]) {
      if (!n) continue;
      const p = pattern(n, free, tall, d, sink.countersink);
      if (!p) return tight(n, d);
      const at = name === "foot_screws" ? [r2(p.at[0]), r2(p.at[1] - thick / 2), "thick"] : [r2(p.at[0]), "leg/2-thick", r2(thick + tall / 2 + p.at[1])];
      // The wall is drilled from inside the corner, where the screw head sits.
      if (name === "foot_screws") parts.push(flat(name, { d: "screw", ...sink }, at, p));
      else for (let row = 0; row < p.count[1]; row += 1) parts.push({ name: `${name}${row || ""}`, shape: "hole", d: "screw", ...sink, turn: [90, 0, 0], at: [at[0], at[1], r2(at[2] + row * p.step[1])], repeat: { count: p.count[0], step: [r2(p.step[0]), 0, 0] } });
    }
    return { params: { wide, leg, high, thick, ...(count ? { screw: d } : {}) }, parts };
  },
  flange(w, t) {
    const bore = t.size(w.bore ?? (w.d ? undefined : w.main), (w.d ?? 80) * 0.42, "bore"), count = w.holes ?? 4, d = w.holeSize ?? t.screw[0], pcd = t.size(w.circle, w.d ? (w.d + bore) / 2 + d * 0.2 : bore + d * 5, "bolt circle"), out = t.size(w.d, pcd + d * 3.6, "across"), thick = t.size(w.thick, max(5, out * 0.09), "thick");
    if (w.holes === undefined) t.guess("4 bolt holes");
    if (!t.saidScrew) t.guess("holes for M4 bolts");
    if (pcd - d < bore + 3 || pcd + d > out - 3) return { problem: `A ${pcd} mm bolt circle does not fit between the ${bore} mm hole and the ${out} mm edge.` };
    if (count * (d + 2) > Math.PI * pcd) return tight(count, d);
    const hub = w.hub === true ? r2(min(pcd - d - 4, bore * 1.35 + 4)) : w.hub, parts = [{ name: "plate", shape: "cylinder", d: "across", h: "thick", chamfer: 1 }];
    if (hub) parts.push({ name: "hub", shape: "cylinder", d: hub, h: "thick*2.2", chamfer: 1 });
    parts.push({ name: "pipe", shape: "hole", d: "bore", at: [0, 0, hub ? "thick*2.2" : "thick"] }, { name: "bolts", shape: "hole", d: "screw", at: ["circle/2", 0, "thick"], ring: { count } });
    return { params: { across: out, thick, bore, circle: pcd, screw: d }, parts };
  },
  spacer(w, t) {
    const inner = t.size(w.bore ?? w.holeSize ?? (w.screw ? t.screw[0] : undefined), (w.d ?? w.main ?? 12) * 0.45, "inside"), d = t.size(w.d ?? (w.bore || w.screw ? undefined : w.main), inner + max(5, inner * 0.8), "across"), h = t.size(w.high ?? w.long ?? w.thick ?? (w.bore || w.screw || w.d ? w.main : undefined), 10, "high");
    if (inner + 1.6 > d) return { problem: `A ${d} mm ring can not have a ${inner} mm hole: its wall would be too thin.` };
    return { params: { across: d, inside: inner, high: h }, parts: [{ name: "ring", shape: "tube", d: "across", inner: "inside", h: "high" }] };
  },
  washer(w, t) {
    const inner = t.size(w.bore ?? (w.screw ? t.screw[0] : undefined), t.screw[0], "inside"), d = t.size(w.d ?? w.main, inner * 2.2, "across"), h = t.size(w.thick ?? w.high, max(1.5, inner * 0.2), "thick");
    if (inner + 1.6 > d) return { problem: `A ${d} mm washer can not have a ${inner} mm hole.` };
    return { params: { across: d, inside: inner, thick: h }, parts: [{ name: "ring", shape: "tube", d: "across", inner: "inside", h: "thick" }] };
  },
  knob(w, t) {
    const d = t.size(w.d ?? w.main, 36, "across"), h = t.size(w.high ?? w.thick, d * 0.6, "high"), bore = t.size(w.bore ?? (w.screw ? w.screw + 0.3 : undefined), 6, "bore"), n = max(6, round(d / 4.5)), cut = r2(d * 0.2);
    if (bore > d * 0.6) return { problem: `A ${bore} mm hole is too wide for a ${d} mm knob.` };
    return { params: { across: d, high: h, bore }, parts: [
      { name: "grip", shape: "cylinder", d: "across", h: "high", chamfer: r2(min(3, h * 0.14)) },
      { name: "flutes", shape: "cylinder", d: cut, h: "high+2", cut: true, at: [r2(d / 2 + cut * 0.22), 0, -1], ring: { count: n } },
      { name: "shaft", shape: "cylinder", d: "bore", h: "high*0.75", cut: true, at: [0, 0, -0.1] },
      ...(w.set ? [{ name: "set_screw", shape: "hole", d: 3, depth: "across/2", axis: "y", at: [0, "across/2", "high*0.3"] }] : [])] };
  },
  gear(w, t) {
    const said = w.d ?? w.main, teeth = w.teeth ?? (said && w.module ? round(said / w.module) - 2 : 20), module = w.module ?? (said ? r2(said / (teeth + 2)) : 2), h = t.size(w.thick ?? w.high, max(5, module * 4), "thick"), root = module * (teeth - 2.5), bore = t.size(w.bore, min(8, root * 0.35), "bore");
    if (!w.teeth) t.guess(`${teeth} teeth`);
    if (!w.module) t.guess(`module ${module}`);
    if (teeth < 6 || teeth > 120) return { problem: `A gear here has 6 to 120 teeth, not ${teeth}.` };
    if (bore > root - 3) return { problem: `A ${bore} mm hole is too wide: the teeth begin at ${r2(root)} mm.` };
    const hub = w.hub === true ? r2(min(root * 0.7, bore * 1.8 + 3)) : w.hub, parts = [{ name: "teeth", shape: "gear", teeth, module: "module", h: "thick", bore: "bore" }];
    if (hub) parts.push({ name: "hub", shape: "tube", d: hub, inner: "bore", h: "thick*1.8" });
    return { params: { module, thick: h, bore }, parts };
  },
  pulley(w, t) {
    const d = t.size(w.d ?? w.main, 50, "across"), wide = t.size(w.wide ?? w.thick, max(10, d * 0.26), "wide"), bore = t.size(w.bore, min(8, d * 0.3), "bore"), v = r2(min(wide * 0.36, d * 0.12));
    if (bore > d - 2 * v - 5) return { problem: `A ${bore} mm hole is too wide for a ${d} mm pulley.` };
    const parts = [{ name: "rim", shape: "revolve", profile: [["bore/2", 0], ["across/2", 0], ["across/2", "wide*0.14"], [`across/2-${v}`, "wide*0.42"], [`across/2-${v}`, "wide*0.58"], ["across/2", "wide*0.86"], ["across/2", "wide"], ["bore/2", "wide"]] }];
    if (w.hub) parts.push({ name: "hub", shape: "tube", d: w.hub === true ? r2(min(d - 2 * v - 2, bore * 1.8 + 5)) : w.hub, inner: "bore", h: "wide*1.5" });
    return { params: { across: d, wide, bore }, parts };
  },
  wheel(w, t) {
    const d = t.size(w.d ?? w.main, 60, "across"), wide = t.size(w.wide ?? w.thick, d * 0.25, "wide"), bore = t.size(w.bore, d * 0.1, "bore"), rim = d * 0.8, hub = max(bore + 5, d * 0.28), cut = r2((rim - hub) / 2 - 2), at = r2((rim + hub) / 4);
    const parts = [{ name: "wheel", shape: "cylinder", d: "across", h: "wide", chamfer: r2(min(2, wide * 0.12)) }, { name: "axle", shape: "hole", d: "bore", at: [0, 0, "wide"] }];
    if (cut > 3) parts.push({ name: "windows", shape: "hole", d: cut, at: [at, 0, "wide"], ring: { count: max(3, min(8, floor((Math.PI * 2 * at) / (cut * 1.35)))) } });
    return bore > d * 0.6 ? { problem: `A ${bore} mm hole is too wide for a ${d} mm wheel.` } : { params: { across: d, wide, bore }, parts };
  },
  box(w, t) {
    const [a, b, c] = w.sizes || [], long = t.size(a ?? w.long ?? w.main, 80, "long"), wide = t.size(b ?? w.wide ?? w.deep, long * 0.65, "wide"), high = t.size(c ?? w.high, min(long, wide) * 0.5, "high"), wall = t.size(w.wall ?? w.thick, 2, "wall");
    if (wall * 2 + 4 > min(long, wide) || wall * 2 > high) return { problem: `Walls of ${wall} mm leave no room inside a ${long} x ${wide} x ${high} mm box.` };
    if (w.corner > min(long, wide) / 2) return { problem: `A corner radius of ${w.corner} mm is too big for a box ${long} x ${wide} mm.` };
    const corner = w.corner ?? (w.round ? r2(min(6, min(long, wide) * 0.12)) : 0), parts = [
      { name: "outside", shape: "box", size: ["long", "wide", "high"], ...(corner ? { round: corner } : {}) },
      { name: "inside", shape: "box", size: ["long-2*wall", "wide-2*wall", "high"], cut: true, at: [0, 0, "wall"], ...(corner > wall ? { round: r2(corner - wall) } : {}) }];
    t.note("The top is open; a lid is a part of its own.");
    if (w.holes) { const { d } = holeOf(w, t, w.holes), p = pattern(w.holes, long - 2 * wall, wide - 2 * wall, d); if (!p) return tight(w.holes, d); parts.push(flat("floor_holes", { d }, [r2(p.at[0]), r2(p.at[1]), "wall"], p)); }
    return { params: { long, wide, high, wall }, parts };
  },
  hook(w, t) {
    const high = t.size(w.high ?? w.long ?? w.main, 60, "high"), wide = t.size(w.wide, max(14, high * 0.3), "wide"), reach = t.size(w.deep, high * 0.55, "reach"), thick = t.size(w.thick, max(4, high * 0.085), "thick"), { d, sink } = holeOf(w, t, 2), n = w.holes ?? 2;
    if (d + 3 > wide) return tight(n, d);
    const low = r2(high * 0.3 + thick), span = high - low - d * 2.4;
    if (n > 1 && span / (n - 1) < d + 2) return tight(n, d);
    const parts = [{ name: "back", shape: "box", size: ["wide", "thick", "high"], at: [0, "thick/2", 0] }, { name: "arm", shape: "box", size: ["wide", "reach", "thick"], at: [0, "-reach/2+0.1", 0] },
      { name: "lip", shape: "box", size: ["wide", "thick", "high*0.3"], at: [0, "-reach+thick/2+0.1", 0] }];
    if (n) parts.push({ name: "screws", shape: "hole", d: "screw", ...sink, turn: [90, 0, 0], at: [0, 0, r2(n > 1 ? low + d * 1.2 : low + (high - low) / 2)], ...(n > 1 ? { repeat: { count: n, step: [0, 0, r2(span / (n - 1))] } } : {}) });
    return { params: { high, wide, reach, thick, ...(n ? { screw: d } : {}) }, parts };
  },
  motor(w, t) {
    const size = { 14: [35.3, 26, 23, 3.4], 17: [42.3, 31, 23, 3.4], 23: [56.4, 47.14, 39, 5.5] }[w.nema ?? 17];
    if (!size) return { problem: "Motor mounts are for NEMA 14, 17 or 23." };
    if (!w.nema) t.guess("a NEMA 17 motor");
    const [face, spacing, middle, screw] = size, pilot = w.pilot ?? w.bore ?? middle, thick = t.size(w.thick, 4, "thick"), foot = t.size(w.deep ?? w.long, face * 1.15, "foot"), up = (z) => ["-spacing/2", "foot/2", z];
    return { name: "motor_mount", params: { face, foot, thick, wall: face + 4, pilot, spacing, screw, base: t.screw[0] }, parts: [
      { name: "foot", shape: "box", size: ["face", "foot", "thick"], round: 3 }, { name: "wall", shape: "box", size: ["face", "thick", "wall"], at: [0, "foot/2-thick/2", 0] },
      { name: "pilot", shape: "hole", d: "pilot", axis: "y", at: [0, "foot/2", "wall/2+thick/2"] },
      ...[-1, 1].map((s) => ({ name: s < 0 ? "motor_low" : "motor_high", shape: "hole", d: "screw", axis: "y", at: up(`wall/2+thick/2${s < 0 ? "-" : "+"}spacing/2`), repeat: { count: 2, step: ["spacing", 0, 0] } })),
      { name: "base_screws", shape: "hole", d: "base", at: ["-(face/2-7)", "-foot/4", "thick"], repeat: { count: 2, step: ["face-14", 0, 0] } }] };
  },
  bearing(w, t) {
    const bore = t.size(w.bore ?? w.d ?? w.main, 16, "bore"), body = bore + max(14, bore * 0.9), long = t.size(w.long, body + 26, "long"), wide = t.size(w.wide ?? w.thick, max(20, bore), "wide"), high = t.size(w.high, body, "high"), { d } = holeOf(w, t, 2);
    if (high < bore + 6 || long < bore + 6 + 2 * (d + 5)) return { problem: `The block is too small for a ${bore} mm shaft.` };
    return { name: "bearing_block", params: { long, wide, high, base: 10, bore, screw: d }, parts: [
      { name: "base", shape: "box", size: ["long", "wide", "base"], round: 3, chamfer: 1 }, { name: "body", shape: "box", size: [r2(min(body, long - 2 * (d + 5))), "wide", "high"], round: 3 },
      { name: "seat", shape: "hole", d: "bore", axis: "y", at: [0, "wide/2", r2(high - bore / 2 - max(3, (high - bore) * 0.3))] },
      { name: "screws", shape: "hole", d: "screw", at: [r2(-long / 2 + (d + 5) / 2), 0, "base"], repeat: { count: 2, step: [r2(long - d - 5), 0, 0] } }] };
  },
  clamp(w, t) {
    const bore = t.size(w.bore ?? w.main, 12, "bore"), d = t.size(w.d, bore + max(12, bore * 0.9), "across"), h = t.size(w.high ?? w.wide ?? w.thick, max(10, bore * 0.8), "high"), { d: screw } = holeOf(w, t, 1), lug = r2(screw * 2 + 2);
    if (d < bore + 5) return { problem: `A ${d} mm collar is too thin round a ${bore} mm shaft.` };
    return { name: "shaft_clamp", params: { across: d, bore, high: h, slit: 2, lug, screw }, parts: [
      { name: "collar", shape: "tube", d: "across", inner: "bore", h: "high" }, { name: "lug", shape: "box", size: [16, "across/2+lug-bore/2-1", "high"], at: [0, "(across/2+lug+bore/2+1)/2", 0] },
      { name: "slit", shape: "box", size: ["slit", "across/2+lug+1", "high+2"], cut: true, at: [0, "(across/2+lug+1)/2", -1] },
      { name: "clamp_screw", shape: "hole", d: "screw", axis: "x", at: [8, "across/2+lug/2", "high/2"] }] };
  },
  hinge(w, t) {
    const [a, b, c] = w.sizes || [], wide = t.size(a ?? w.wide ?? w.main, 40, "wide"), high = t.size(b ?? w.high ?? w.long, wide * 1.25, "high"), thick = t.size(c ?? w.thick, 2.5, "thick"), n = w.holes ?? 2, { d, sink } = holeOf(w, t, n), barrel = t.size(w.barrel ?? w.d, max(8, thick * 4), "barrel");
    if (n * (d + 3) > high || d + 4 > wide * 0.5) return tight(n, d);
    return { name: "hinge_leaf", params: { wide, high, thick, barrel, screw: d }, parts: [
      { name: "leaf", shape: "box", size: ["wide", "high", "thick"], round: 2, at: ["wide/2", 0, 0] }, { name: "barrel", shape: "cylinder", d: "barrel", h: "high", axis: "y", at: [0, "-high/2", "barrel/2"] },
      { name: "pin", shape: "hole", d: "barrel*0.5", axis: "y", at: [0, "high/2", "barrel/2"] },
      { name: "gaps", shape: "box", size: ["barrel+2", "high/5+0.6", "barrel+2"], cut: true, at: [0, "-high/5", -1], repeat: { count: 2, step: [0, "2*high/5", 0] } },
      ...(n ? [{ name: "screws", shape: "hole", d: "screw", ...sink, at: ["wide*0.68", r2(-high / 2 + high / (2 * n)), "thick"], repeat: { count: n, step: [0, r2(high / n), 0] } }] : [])] };
  },
};
