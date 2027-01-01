// The door to the sound effects (audio/): the WAV file, and what can be measured in its waves.
import { kit } from "./kit.js";

const decibel = (v) => Number((20 * Math.log10(Math.max(v, 1e-6))).toFixed(1));
export async function make(recipe) {
  if (recipe?.kind === "music") return { problem: "this is for short sounds; a song is made with the tool song" };
  const made = (await kit("audio/render.mjs")).render({ ...recipe, variations: 1 });
  if (!made.ok) return { problem: made.error };
  let top = 0, power = 0;
  for (const side of [made.L, made.R]) for (const v of side) { top = Math.max(top, Math.abs(v)); power += v * v; }
  const last = made.L.length - 1, ends = Math.max(...[made.L, made.R].flatMap((c) => [Math.abs(c[0]), Math.abs(c[last])])), loudness = decibel(Math.sqrt(power / (2 * made.L.length)));
  const facts = { length: Number(made.duration.toFixed(3)), loudness, peak: decibel(top), kind: recipe.kind, "can be heard": loudness > -50, "too loud": top > 0.999, "click at the ends": ends > 0.01 };
  return { facts, size: `${facts.length} seconds, ${loudness} dB`, show: { kind: "sound", wav: made.wav, L: made.L }, files: { WAV: [`${recipe.kind}.wav`, made.wav] }, find: (fact) => (Object.hasOwn(facts, fact) ? facts[fact] : undefined) };
}
export const factWords = "length (seconds), kind. Every sound is made equally loud and the game turns it down, so write no line about loud or soft";
