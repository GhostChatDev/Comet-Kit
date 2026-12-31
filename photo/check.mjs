// Checks a picture recipe before anything is built: [] when it is good, else plain sentences, the first one first.
const HEX = /^#[0-9a-f]{6}$/i;
const NAME = /^[a-z][a-z0-9_-]{0,31}$/i;
const LIMITS = { parts: 12, marks: 60, strokes: 60, points: 200 };

const number = (v, low, high) => typeof v === "number" && Number.isFinite(v) && v >= low && v <= high;

function badLine(line, who, { least = 3, low = -200 } = {}) {
  if (!Array.isArray(line) || line.length < least || line.length > LIMITS.points) return `${who} needs ${least} to ${LIMITS.points} points.`;
  const bad = line.findIndex((p) => !Array.isArray(p) || p.length < 2 || p.length > 3 || !number(p[0], low, 200) || !number(p[1], -200, 200) || (p[2] !== undefined && p[2] !== 0 && p[2] !== 1));
  if (bad >= 0) return `Point ${bad + 1} of ${who} must be [across, up] with numbers from ${low} to 200, and a 1 behind them for a sharp corner.`;
  // Two points in one place, one after the other, leave the curve no way to go.
  const twin = line.findIndex((p, i) => i && Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) < 0.02);
  return twin > 0 ? `Points ${twin} and ${twin + 1} of ${who} lie in one place; leave one out.` : "";
}

function badLoops(lines, who) {
  if (!Array.isArray(lines) || !lines.length || lines.length > 12) return `${who} needs "lines": 1 to 12 closed outlines.`;
  for (const [i, line] of lines.entries()) {
    const bad = badLine(line, `outline ${i + 1} of ${who}`);
    if (bad) return bad;
  }
  const [first] = lines, xs = first.map((p) => p[0]), ys = first.map((p) => p[1]);
  return Math.max(...xs) - Math.min(...xs) < 0.5 || Math.max(...ys) - Math.min(...ys) < 0.5 ? `Outline 1 of ${who} is too thin to be a form.` : "";
}

function badPart(part, colour) {
  if (!part || typeof part !== "object") return "Every part is an object with name, form and colour.";
  if (!NAME.test(part.name || "")) return `A part name is English letters, numbers, - and _, got ${JSON.stringify(part.name)}.`;
  const who = `the part ${part.name}`;
  if (!colour(part.colour)) return `The colour of ${who} must be a palette name or "#rrggbb".`;
  if (part.form === "turn") {
    const bad = badLine(part.line, `the line of ${who}`, { least: 2, low: 0 });
    if (bad) return bad;
    if (part.line.some((p, i) => i && p[1] < part.line[i - 1][1])) return `The line of ${who} must go upward, from its foot to its top.`;
    if (part.line.at(-1)[1] - part.line[0][1] < 0.5 || Math.max(...part.line.map((p) => p[0])) < 0.5) return `The line of ${who} is too small to be a form.`;
    if (part.x !== undefined && !number(part.x, -200, 200)) return `"x" of ${who} is a number from -200 to 200.`;
    if (part.open !== undefined && !(part.open && number(part.open.wall, 0.5, 40) && number(part.open.floor, 0.5, 190))) return `"open" of ${who} needs wall (0.5 to 40) and floor (0.5 to 190).`;
    if (part.open?.lip !== undefined && !number(part.open.lip, 0.05, 2)) return `"lip" of ${who} is a number from 0.05 to 2.`;
    if (part.open && part.open.floor > part.line.at(-1)[1] - 3) return `The floor of ${who} must lie at least 3 under its top.`;
    return "";
  }
  if (part.form !== "puff") return `The form of ${who} is turn or puff, got ${JSON.stringify(part.form)}.`;
  if (part.deep !== undefined && !number(part.deep, 0.1, 4)) return `"deep" of ${who} is a number from 0.1 to 4.`;
  if (part.flat !== undefined && !number(part.flat, 1, 100)) return `"flat" of ${who} is half its thickness, from 1 to 100.`;
  if (part.bumps !== undefined && !(Array.isArray(part.bumps) && part.bumps.length <= 1200 && part.bumps.every((b) => Array.isArray(b) && b.length === 4 && number(b[0], -200, 200) && number(b[1], -200, 200) && number(b[2], 0.5, 100) && number(b[3], -50, 50)))) return `"bumps" of ${who} is a list of [across, up, radius, height], at most 1200.`;
  if (part.z !== undefined && !number(part.z, -200, 200)) return `"z" of ${who} is a number from -200 to 200.`;
  return badLoops(part.lines, who);
}

export function findPhotoProblems(recipe) {
  const say = (text) => (text ? [text] : []);
  if (!recipe || typeof recipe !== "object" || Array.isArray(recipe) || recipe.kind !== "photo") return ['A picture recipe has "kind": "photo".'];
  if (recipe.name !== undefined && (typeof recipe.name !== "string" || recipe.name.length > 40)) return ["The name is a word of at most 40 letters."];
  if (recipe.pitch !== undefined && !number(recipe.pitch, 0, 60)) return ['"pitch" (how far the camera looks down) is a number from 0 to 60.'];
  if (recipe.base !== undefined && !number(recipe.base, -100, 100)) return ['"base" is a number from -100 to 100.'];
  if (recipe.far !== undefined && !number(recipe.far, 250, 10000)) return ['"far" (how far the camera is) is a number from 250 to 10000.'];
  const palette = recipe.palette ?? {};
  if (typeof palette !== "object" || Array.isArray(palette) || Object.keys(palette).length > 40 || !Object.values(palette).every((c) => typeof c === "string" && HEX.test(c))) return ["The palette gives each colour name a value like #3f6fa8, at most 40 of them."];
  const colour = (c) => typeof c === "string" && (Object.hasOwn(palette, c) || HEX.test(c));
  for (const [key, most] of [["parts", LIMITS.parts], ["marks", LIMITS.marks], ["strokes", LIMITS.strokes]]) {
    if (key !== "parts" && recipe[key] === undefined) continue;
    if (!Array.isArray(recipe[key]) || recipe[key].length > most || (key === "parts" && !recipe.parts.length)) return [`"${key}" is a list of ${key === "parts" ? 1 : 0} to ${most}.`];
  }
  for (const part of recipe.parts) { const bad = badPart(part, colour); if (bad) return say(bad); }
  const names = recipe.parts.map((p) => p.name);
  if (new Set(names).size < names.length) return ["Two parts have the same name."];
  for (const [i, mark] of (recipe.marks || []).entries()) {
    const who = `mark ${i + 1}`;
    if (!mark || !colour(mark.colour)) return [`The colour of ${who} must be a palette name or "#rrggbb".`];
    if (mark.rise !== undefined && !number(mark.rise, -10, 10)) return [`"rise" of ${who} is a number from -10 to 10.`];
    if (mark.shine !== undefined && !number(mark.shine, 0, 1)) return [`"shine" of ${who} is a number from 0 to 1.`];
    if (mark.band !== undefined) {
      if (!Array.isArray(mark.band) || mark.band.length !== 2 || !mark.band.every((v) => number(v, -200, 200)) || mark.band[0] >= mark.band[1]) return [`"band" of ${who} is two heights, the lower one first.`];
      continue;
    }
    const bad = badLoops(mark.lines, who);
    if (bad) return [bad];
  }
  for (const [i, stroke] of (recipe.strokes || []).entries()) {
    const bad = badLine(stroke?.line, `stroke ${i + 1}`, { least: 2 });
    if (bad) return [bad];
    if (!number(stroke.width, 0.3, 30) || !number(stroke.depth, -10, 10)) return [`Stroke ${i + 1} needs width (0.3 to 30) and depth (-10 to 10; below 0 is a groove).`];
  }
  const { grain } = recipe;
  if (grain !== undefined && !(grain && number(grain.size, 0.3, 30) && number(grain.depth, 0, 3))) return ['"grain" needs size (0.3 to 30) and depth (0 to 3).'];
  return [];
}
