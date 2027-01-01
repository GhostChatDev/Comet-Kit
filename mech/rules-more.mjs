// The rules of the shapes only the exact maker has, and of the steps that change what is there: fillet, chamfer, shell.
import { letterOf } from "./letters.mjs";
import { isStepName } from "./import.mjs";

/** shape -> [needed, optional], as SHAPES in rules.mjs */
export const MORE = {
  fillet: [["edges", "r"], []], chamfer: [["edges", "c"], []], shell: [["wall"], ["open"]],
  loft: [["sections"], ["smooth"]], sweep: [["along"], ["d", "inner", "width", "h", "bend"]],
  thread: [["d", "h"], ["pitch", "play"]], text: [["text", "tall", "h"], ["bold"]],
  import: [["step"], []],
};
export const CHANGING = ["fillet", "chamfer", "shell"];
/** What the old maker can not do. */
export const ONLY_EXACT = ["fillet", "chamfer", "shell", "loft", "sweep", "thread", "import"];
/** ISO 261 coarse pitch: the width of a screw -> its pitch, in millimetres. */
export const PITCH = { 1.6: 0.35, 2: 0.4, 2.5: 0.45, 3: 0.5, 4: 0.7, 5: 0.8, 6: 1, 8: 1.25, 10: 1.5, 12: 1.75, 14: 2, 16: 2, 18: 2.5, 20: 2.5, 22: 2.5, 24: 3, 27: 3, 30: 3.5, 36: 4 };
const MOST_TURNS = 150, MOST_LETTERS = 40;

/** Reads the own fields of such a shape into `p`. `read` = { number, size, list, say }: say(sentence) tells a mistake. */
export function readMore(raw, p, { number, size, list, say }) {
  const names = (v, label) => {
    const all = Array.isArray(v) ? v : [v];
    if (!all.length || all.length > 50 || !all.every((n) => typeof n === "string" && n.trim() && n.length < 100)) { say(`"${label}" is a name or a list of names, like "plate:top"`); return []; }
    return all.map((n) => n.trim());
  };
  if (raw.shape === "import") { if (isStepName(raw.step)) p.step = raw.step; else say('"step" is the plain name of a STEP file in the output folder, like "bracket.step"'); }
  if (raw.r !== undefined) p.r = size(raw.r, "r");
  if (raw.c !== undefined) p.c = size(raw.c, "c");
  if (raw.edges !== undefined) p.edges = names(raw.edges, "edges");
  if (raw.shape === "shell") { p.wall = raw.wall === undefined ? NaN : size(raw.wall, "wall"); p.open = names(raw.open ?? "top", "open"); }
  if (raw.shape === "loft") {
    if (raw.smooth !== undefined && typeof raw.smooth !== "boolean") say('"smooth" is true or false');
    p.smooth = raw.smooth === true;
    if (!Array.isArray(raw.sections) || raw.sections.length < 2 || raw.sections.length > 20) say('"sections" is a list of 2 to 20, like [{"z": 0, "d": 20}, {"z": 30, "size": [10, 10]}]');
    else p.sections = raw.sections.map((s) => {
      if (!s || typeof s !== "object" || [s.d, s.size, s.points].filter((v) => v !== undefined).length !== 1 || s.z === undefined) { say('each of "sections" has "z" and one of "d", "size" or "points"'); return { z: NaN }; }
      const odd = Object.keys(s).find((k) => !["z", "d", "size", "points", "round", "at"].includes(k));
      if (odd) say(`"sections" has no "${odd}": use z, d, size, points, round, at`);
      const one = { z: number(s.z, "section z"), at: s.at === undefined ? [0, 0] : list(s.at, "section at", 2), round: s.round === undefined ? 0 : number(s.round, "section round", { min: 0 }) };
      if (s.d !== undefined) one.d = size(s.d, "section d");
      if (s.size !== undefined) { one.size = list(s.size, "section size", 2, size); if (one.round >= Math.min(...one.size) / 2) say('"round" of a section is less than half its smaller side'); }
      if (s.points !== undefined) { if (Array.isArray(s.points) && s.points.length >= 3 && s.points.length <= 200) one.points = s.points.map((q) => list(q, "section points", 2)); else say('"points" of a section is a list of 3 to 200 points'); }
      return one;
    });
    if (p.sections?.some((s, i) => i && !(s.z > p.sections[i - 1].z))) say('each of "sections" lies higher than the one before: a bigger "z"');
  }
  if (raw.shape === "sweep") {
    if ((raw.d === undefined) === (raw.width === undefined || raw.h === undefined)) say('a sweep has "d" for a round one, or "width" and "h" for a bar');
    if (raw.inner !== undefined && raw.d === undefined) say('"inner" goes with "d"');
    p.bend = raw.bend === undefined ? 0 : number(raw.bend, "bend", { min: 0 });
    if (!Array.isArray(raw.along) || raw.along.length < 2 || raw.along.length > 50) { say('"along" is a list of 2 to 50 points [[x, y, z], ...]'); return; }
    p.along = raw.along.map((q) => list(q, "along", 3));
    const long = p.along.slice(1).map((q, i) => Math.hypot(...q.map((v, k) => v - p.along[i][k])));
    if (long.some((l) => l < 0.05)) { say('two points of "along" lie on one spot'); return; }
    if (p.bend) {
      if (p.bend < (p.d ?? p.width) / 2) say(`"bend" ${p.bend} is tighter than half the width: it would fold into itself`);
      const back = p.along.map((q, i) => {
        if (!i || i === p.along.length - 1) return 0;
        const cos = q.reduce((s, v, k) => s + (p.along[i - 1][k] - v) * (p.along[i + 1][k] - v), 0) / long[i - 1] / long[i];
        return p.bend / Math.tan(Math.acos(Math.max(-1, Math.min(1, cos))) / 2);
      });
      if (long.some((l, i) => back[i] + back[i + 1] > l + 1e-6)) say(`"bend" ${p.bend} needs longer straight pieces between the corners of "along"`);
    }
  }
  if (raw.shape === "thread" && raw.d !== undefined && raw.h !== undefined) {
    p.play = raw.play === undefined ? 0 : number(raw.play, "play", { min: 0, max: 2 });
    if (raw.pitch !== undefined) p.pitch = number(raw.pitch, "pitch", { min: 0.2, max: 20 });
    else if (Object.hasOwn(PITCH, p.d)) p.pitch = PITCH[p.d];
    else { say(`M${p.d} has no usual pitch: give "pitch", or take d ${Object.keys(PITCH).sort((a, b) => a - b).join(", ")}`); return; }
    if (p.pitch * 1.3 + p.play >= p.d) say(`"pitch" ${p.pitch} is too big for d ${p.d}`);
    if (p.h / p.pitch > MOST_TURNS + 1e-6) say(`this thread has ${Math.ceil(p.h / p.pitch)} turns, at most ${MOST_TURNS} can be made: thread only the last ${Number((MOST_TURNS * p.pitch).toFixed(1))} mm`);
  }
  if (raw.shape === "text") {
    p.text = raw.text;
    p.tall = raw.tall === undefined ? NaN : number(raw.tall, "tall", { min: 1 });
    p.bold = raw.bold === undefined ? 1 : number(raw.bold, "bold", { min: 0.4, max: 1.6 });
    if (typeof raw.text !== "string" || !raw.text.trim() || [...raw.text].length > MOST_LETTERS) { say(`"text" is 1 to ${MOST_LETTERS} letters`); return; }
    const odd = [...raw.text].find((c) => letterOf(c) === null);
    if (odd) say(`there is no letter "${odd}": use A to Z, 0 to 9 and . , : - + / = ( ) # % ! ? & ' " _`);
  }
}
