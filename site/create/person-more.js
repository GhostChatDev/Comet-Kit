// More moves for a low poly person in 3D: jump, hurt, fall and cheer. The poses are those of the sprite sheets (facet/moves-pixel.js);
// there the sheet maker lifted and laid down the figure, here the hips do it. The run of the sheets slides in 3D, so it is not offered.
import { build, fileOf } from "../facet/hero.js";
import { piecesOf, placed, pointsAt, readMoving } from "./moving-file.js";

export const USUAL = ["idle", "walk", "strike"], MORE = { jump: "Jump", hurt: "Get hit", fall: "Fall over", cheer: "Cheer" };
const HIGH = 0.34, AIR = [0.3, 0.72]; // metres, and the part of the jump in the air

/** A built person with the usual moves and those of `names`. */
export async function buildWith(person, names) {
  if (names.length) await import("../facet/moves-pixel.js"); // it adds to the shared table, so the list below is always cut to what was asked
  const made = build(person), wanted = [...USUAL, ...Object.keys(MORE).filter((n) => names.includes(n))];
  made.moves = wanted.map((n) => made.moves.find((m) => m.name === n)); made.report.moves = wanted;
  const hips = (name) => made.moves.find((m) => m.name === name).tracks.find((t) => t.path === "translation").values;
  if (names.includes("jump")) { const at = hips("jump"), last = at.length / 3 - 1; for (let i = 0; i <= last; i += 1) { const u = (i / last - AIR[0]) / (AIR[1] - AIR[0]); if (u > 0 && u < 1) at[i * 3 + 1] += HIGH * 4 * u * (1 - u); } }
  if (names.includes("fall")) {
    // Who has fallen stays down: the last picture is the one before it, not the first.
    const fall = made.moves.find((m) => m.name === "fall"), frames = fall.times.length;
    for (const t of fall.tracks) { const wide = t.values.length / frames; for (let k = 0; k < wide; k += 1) t.values[(frames - 1) * wide + k] = t.values[(frames - 2) * wide + k]; }
    // And the lowest point of the whole body lies on the floor, not only the soles.
    const file = readMoving(await fileOf(made)), pieces = piecesOf(file), move = file.moves.find((m) => m.name === "fall"), all = (p) => Array.from({ length: p.positions.length / 3 }, (_, i) => i), at = hips("fall");
    fall.times.forEach((time, i) => { let low = Infinity; for (const l of pointsAt(file, pieces, placed(file, move, time), all)) for (let v = 1; v < l.length; v += 3) low = Math.min(low, l[v]); at[i * 3 + 1] -= low; });
  }
  return made;
}
