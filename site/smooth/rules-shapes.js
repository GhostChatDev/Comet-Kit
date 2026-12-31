// The words each shape needs, for parts and for paint.
import { MOODS } from "./mouth.js";
const inside = (v, low, high) => Number.isFinite(v) && v >= low && v <= high;
const list = (v, n, ok) => Array.isArray(v) && v.length === n && v.every(ok);
const many = (v, low, high, ok) => Array.isArray(v) && v.length >= low && v.length <= high && v.every(ok);
const isPoint = (v) => list(v, 3, (c) => inside(c, -10, 10));
const isSize = (c) => inside(c, 0.001, 10);

const CHECKS = {
  at: [isPoint, "needs three numbers from -10 to 10"],
  from: [isPoint, "needs three numbers from -10 to 10"],
  to: [isPoint, "needs three numbers from -10 to 10"],
  size: [(v) => list(v, 3, isSize), "needs three numbers over 0"],
  turn: [(v) => list(v, 3, (c) => inside(c, -360, 360)), "needs three angles in degrees"],
  round: [(v) => inside(v, 0, 10), "is a number from 0 to 10"],
  thick: [(v) => inside(v, 0.004, 2), "is a number from 0.004 to 2"],
  bow: [(v) => inside(v, -2, 2), "is a number from -2 to 2"],
  flat: [(v) => inside(v, 0.1, 1), "is a number from 0.1 to 1"],
  loop: [(v) => typeof v === "boolean", "is true or false"],
  folds: [(v) => Array.isArray(v) && v.length === 2 && inside(v[0], 0, 0.5) && inside(v[1], 0, 12), "needs a depth up to 0.5 and a count up to 12"],
  through: [(v) => typeof v === "boolean", "is true or false"],
  sag: [(v) => inside(v, -0.5, 0.5), "is a number from -0.5 to 0.5"],
  ribs: [(v, p) => many(v, 1, 24, (r) => many(r, 2, 6, (i) => isPoint(i) || (Number.isInteger(i) && i >= 0 && i < p.points?.length))), "needs lines of 2 to 6 corner numbers or points"],
  bevel: [(v) => inside(v, 0, 1), "is a number from 0 to 1"],
  hub: [isPoint, "needs three numbers from -10 to 10"],
  inner: [(v) => typeof v === "string", "is a colour"],
  open: [(v) => inside(v, -60, 80), "is an angle from -60 to 80"],
  dents: [(v, p) => inside(v, 0, 0.45) || list(v, p.points?.length, (c) => inside(c, 0, 0.45)), "is a number from 0 to 0.45, or one for each edge"],
};

const SHAPES = {
  ball: { need: ["at", "size"], may: ["turn"] },
  box: { need: ["at", "size"], may: ["round", "turn"] },
  limb: { need: ["from", "to", "r"], may: ["flat"], r: [(v) => list(v, 2, isSize), "needs two numbers over 0"] },
  cone: { need: ["from", "to", "r"], may: ["flat"], r: [isSize, "needs one number over 0"] },
  ring: { need: ["at", "r"], may: ["turn", "flat"], r: [(v) => list(v, 2, isSize), "needs two numbers over 0"] },
  curve: {
    need: ["points", "r"], may: ["flat", "loop"],
    r: [(v, p) => list(v, p.points?.length, isSize), "needs one number over 0 for each point"],
    points: [(v) => many(v, 2, 16, isPoint), "needs 2 to 16 points"],
  },
  lid: { need: ["at", "size", "thick", "open"], may: ["turn", "inner"] },
  sheet: { need: ["points", "thick"], may: ["dents", "bow", "folds", "bevel", "hub", "inner", "through", "sag", "ribs"], points: [(v) => many(v, 3, 24, isPoint), "needs 3 to 24 points"] },
};

const PART = ["id", "mesh", "shape", "blend", "cut", "mirror", "bone", "colour", "rim"];
const PAINT = ["mesh", "shape", "colour", "soft", "strength", "mirror", "dent"];

const EYE = ["id", "mesh", "at", "r", "mirror", "bone", "iris", "pupil", "size", "lash", "open", "tilt", "thick", "yaw"];
const EYE_NUMBERS = { r: [0.01, 1], size: [0.2, 1.2], open: [-20, 80], tilt: [-40, 40], thick: [0.05, 0.5], yaw: [-90, 90] };

/** The faults of one of the recipe's "eyes". */
export function eyeFaults(eye, who, names) {
  const out = Object.keys(eye).filter((k) => !EYE.includes(k)).map((k) => `${who}: unknown key '${k.slice(0, 30)}'`);
  if (typeof eye.id !== "string" || !/^[A-Za-z][A-Za-z0-9_ -]{0,30}$/.test(eye.id)) out.push(`${who} needs an id`);
  if (!names.mesh(eye.mesh)) out.push(`${who}: there is no mesh for it to sit in`);
  if (!isPoint(eye.at)) out.push(`${who}: at needs three numbers from -10 to 10`);
  for (const [key, [low, high]] of Object.entries(EYE_NUMBERS)) {
    if ((key === "r" || eye[key] !== undefined) && !inside(eye[key], low, high)) out.push(`${who}: ${key} is from ${low} to ${high}`);
  }
  for (const key of ["iris", "lash"]) if ((key !== "lash" || eye[key] !== undefined) && !names.colour(eye[key])) out.push(`${who}: ${key} must be in colours, or like #1f6fb0`);
  if (eye.pupil !== undefined && !["round", "slit"].includes(eye.pupil)) out.push(`${who}: pupil is round or slit`);
  if (eye.bone !== undefined && !names.bone(eye.bone)) out.push(`${who}: there is no bone '${String(eye.bone).slice(0, 40)}'`);
  if (eye.mirror !== undefined && typeof eye.mirror !== "boolean") out.push(`${who}: mirror is true or false`);
  return out;
}

const MOUTH = ["mesh", "at", "w", "h", "mood", "shape", "teeth", "fangs", "weight", "lip", "tongue", "inside", "bone"];

/** The faults of one of the recipe's "mouths". */
export function mouthFaults(mouth, who, names) {
  const out = Object.keys(mouth).filter((k) => !MOUTH.includes(k)).map((k) => `${who}: unknown key '${k.slice(0, 30)}'`);
  if (!names.mesh(mouth.mesh)) out.push(`${who}: there is no mesh for it to sit on`);
  if (!isPoint(mouth.at)) out.push(`${who}: at needs three numbers from -10 to 10`);
  if (!inside(mouth.w, 0.01, 1)) out.push(`${who}: w is from 0.01 to 1`);
  if (mouth.h !== undefined && !inside(mouth.h, 0.005, 1)) out.push(`${who}: h is from 0.005 to 1`);
  if (mouth.weight !== undefined && !inside(mouth.weight, 0.3, 3)) out.push(`${who}: weight is from 0.3 to 3`);
  if (mouth.mood !== undefined && !MOODS.includes(mouth.mood)) out.push(`${who}: mood is one of ${MOODS.join(", ")}`);
  if (mouth.shape !== undefined && mouth.shape !== "cat") out.push(`${who}: shape is cat, or not there`);
  if (mouth.teeth !== undefined && ![0, 1, 2].includes(mouth.teeth)) out.push(`${who}: teeth is 0, 1 or 2 rows`);
  if (mouth.fangs !== undefined && typeof mouth.fangs !== "boolean") out.push(`${who}: fangs is true or false`);
  for (const key of ["lip", "tongue", "inside"]) if (mouth[key] !== undefined && !names.colour(mouth[key])) out.push(`${who}: ${key} must be in colours, or like #1f6fb0`);
  if (mouth.bone !== undefined && !names.bone(mouth.bone)) out.push(`${who}: there is no bone '${String(mouth.bone).slice(0, 40)}'`);
  return out;
}

const PATTERN = ["name", "size", "depth", "clear", "pins"];
const NAMES = ["scales", "leather", "folds"];

/** The faults of a mesh's "pattern". A size of 0 is a fault: it would be thinner than the picture. */
export function patternFaults(pattern, who) {
  if (!pattern || typeof pattern !== "object" || !NAMES.includes(pattern.name)) return [`${who}: pattern needs a name: ${NAMES.join(", ")}`];
  const out = Object.keys(pattern).filter((k) => !PATTERN.includes(k)).map((k) => `${who}: unknown key '${k.slice(0, 30)}'`);
  if (pattern.size !== undefined && !inside(pattern.size, 0.02, 2)) out.push(`${who}: pattern size is from 0.02 to 2`);
  if (pattern.depth !== undefined && !inside(pattern.depth, 0, 0.05)) out.push(`${who}: pattern depth is from 0 to 0.05`);
  if (pattern.clear !== undefined && !many(pattern.clear, 0, 16, (c) => !!c && isPoint(c.at) && inside(c.r, 0, 5) && (c.soft === undefined || inside(c.soft, 0.001, 5)))) out.push(`${who}: pattern clear is a list of { at, r, soft }`);
  if (pattern.pins !== undefined && !many(pattern.pins, 1, 8, isPoint)) out.push(`${who}: pattern pins are 1 to 8 points`);
  return out;
}

/** A bead round a part's edge: round a cut, or round a part of a shell. */
function rimFaults({ rim, shape }, who, names) {
  if (!rim || typeof rim !== "object" || Object.keys(rim).some((k) => k !== "r" && k !== "colour")) return [`${who}: rim is { r, colour }`];
  const out = [];
  if (!["curve", "ball", "box"].includes(shape)) out.push(`${who}: a rim goes round a curve, ball or box`);
  if (!inside(rim.r, 0.004, 0.06)) out.push(`${who}: rim r is from 0.004 to 0.06`);
  if (!names.colour(rim.colour)) out.push(`${who}: rim colour must be in colours, or like #1f6fb0`);
  return out;
}

const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** A form with no length or no width makes no solid. */
function formFaults({ shape, from, to, points }, who) {
  if ((shape === "limb" || shape === "cone") && apart(from, to) < 0.001) return [`${who}: from and to must be two different places`];
  if (shape === "curve" && points.every((p) => apart(p, points[0]) < 0.001)) return [`${who}: points must not all be one place`];
  if (shape !== "sheet") return [];
  // The widest triangle on the longest line: its height is the sheet's width.
  const ends = points.flatMap((a) => points.map((b) => [a, b])).reduce((m, e) => (apart(...e) > apart(...m) ? e : m));
  const long = apart(...ends);
  const wide = Math.max(...points.map((p) => {
    const [u, v] = [ends[1], p].map((q) => q.map((c, k) => c - ends[0][k]));
    return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / (long || 1);
  }));
  return long < 0.002 || wide < 0.002 ? [`${who}: its points lie on one line, so the sheet has no width`] : [];
}

export function partFaults(part, who, names, isPaint) {
  const out = [];
  const shape = Object.hasOwn(SHAPES, part.shape) ? SHAPES[part.shape] : null;
  if (!shape) return [`${who}: shape is one of ${Object.keys(SHAPES).join(", ")}`];
  const keys = [...(isPaint ? PAINT : PART), ...shape.need, ...shape.may];
  for (const key of Object.keys(part)) if (!keys.includes(key)) out.push(`${who}: unknown key '${key.slice(0, 30)}'`);
  for (const key of [...shape.need, ...shape.may]) {
    if (part[key] === undefined && shape.may.includes(key)) continue;
    const [ok, words] = shape[key] || CHECKS[key];
    if (!ok(part[key], part)) out.push(`${who}: ${key} ${words}`);
  }
  if (!out.length) out.push(...formFaults(part, who));
  if (!names.mesh(part.mesh)) out.push(`${who}: needs a mesh name`);
  if (!names.colour(part.colour) && !(part.cut && part.colour === undefined)) out.push(`${who}: colour must be in colours, or like #1f6fb0`);
  if (part.bone !== undefined && !names.bone(part.bone)) out.push(`${who}: there is no bone '${String(part.bone).slice(0, 40)}'`);
  for (const key of ["cut", "mirror"]) if (part[key] !== undefined && typeof part[key] !== "boolean") out.push(`${who}: ${key} is true or false`);
  if (part.blend !== undefined && !inside(part.blend, 0, 1)) out.push(`${who}: blend is from 0 to 1`);
  if (part.soft !== undefined && !inside(part.soft, 0.001, 1)) out.push(`${who}: soft is from 0.001 to 1`);
  if (part.inner !== undefined && !names.colour(part.inner)) out.push(`${who}: inner must be in colours, or like #1f6fb0`);
  if (part.dent !== undefined && !inside(part.dent, 0, 0.05)) out.push(`${who}: dent is from 0 to 0.05`);
  if (part.rim !== undefined) out.push(...rimFaults(part, who, names));
  if (part.strength !== undefined && !inside(part.strength, 0, 1)) out.push(`${who}: strength is from 0 to 1`);
  return out;
}
