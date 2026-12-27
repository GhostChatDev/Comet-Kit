/** A quick word before a smooth 3D build that would run for minutes. */

// Cutting round shapes out of each other grows with the square of how many overlap.
// Measured: 1,224 overlapping pairs of balls took 26 s, 2,129 took 50 s; our templates stay under 400.
const LIMIT = 2500;

const isRound = (p) => p.shape === "sphere" || p.shape === "cylinder" || p.shape === "cone" || p.round > 0;

/** "" when the recipe can be built in time, else one sentence saying why not. */
export function tooHeavy(recipe) {
  const boxes = [];
  for (const p of recipe.parts.filter(isRound)) {
    const copies = (p.repeat?.count || 1) * 2 ** (p.mirror || "").length;
    const step = p.repeat?.step || [0, 0, 0];
    for (let n = 0; n < copies; n += 1) boxes.push({ lo: p.at.map((v, i) => v + step[i] * (n % (p.repeat?.count || 1))), size: p.size });
  }
  let pairs = 0;
  for (let i = 0; i < boxes.length && pairs <= LIMIT; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i], b = boxes[j];
      if ([0, 1, 2].every((k) => a.lo[k] < b.lo[k] + b.size[k] && b.lo[k] < a.lo[k] + a.size[k])) pairs += 1;
    }
  }
  return pairs > LIMIT ? `${boxes.length} round shapes that overlap this much take too long to build; use fewer, or space them apart.` : "";
}
