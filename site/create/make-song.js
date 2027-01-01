// The door to the songs (audio/): the WAV file, and what can be heard in it by code: length, tempo, loudness, holes, the seam of a loop.
import { kit } from "./kit.js";

const HOP = 441, QUIET = 0.003, decibel = (v) => Number((20 * Math.log10(Math.max(v, 1e-6))).toFixed(1)), round = (v, n = 2) => Number(v.toFixed(n));

/** What the two sides of a song hold. `about`: the tempo it should have; the one that is heard is looked for around it. */
export function heardIn(L, R, about, loop) {
  const env = []; let top = 0, power = 0;
  for (let i = 0; i + HOP <= L.length; i += HOP) { let p = 0; for (let k = i; k < i + HOP; k += 1) { p += L[k] ** 2 + R[k] ** 2; top = Math.max(top, Math.abs(L[k]), Math.abs(R[k])); } power += p; env.push(Math.sqrt(p / HOP / 2)); }
  let silence = 0, run = 0; for (const e of env) { run = e < QUIET ? run + 1 : 0; silence = Math.max(silence, run); }
  // Where the sound sets in, again and again: the tempo whose beats fall on these moments best.
  const hits = env.map((e, i) => Math.max(0, Math.log(0.001 + e) - Math.log(0.001 + (env[i - 1] ?? e)))), fit = (bpm) => [1, 2, 4].reduce((sum, part) => { let x = 0, y = 0; hits.forEach((h, i) => { const a = (2 * Math.PI * i * part * HOP * bpm) / 44100 / 60; x += h * Math.cos(a); y += h * Math.sin(a); }); return sum + Math.hypot(x, y); }, 0);
  let tempo = about, best = 0; for (let bpm = about * 0.85; bpm <= about * 1.15; bpm += 0.1) { const f = fit(bpm); if (f > best) [best, tempo] = [f, bpm]; }
  // A loop must go on from its last moment to its first; a song that ends must end at nothing.
  const last = L.length - 1, jump = loop ? Math.max(Math.abs(L[0] - L[last]), Math.abs(R[0] - R[last])) : Math.max(...[L, R].flatMap((c) => [Math.abs(c[0]), Math.abs(c[last])]));
  return { tempo: round(tempo, 1), silence: round(silence / 100), click: jump > 0.02, loudness: decibel(Math.sqrt(power / (2 * env.length * HOP))), peak: decibel(top), loud: top > 0.999 };
}
/** Beside the page, so that it can still be touched; in Node right here. */
async function rendered(recipe) {
  if (typeof Worker === "undefined" || typeof document === "undefined") return (await kit("audio/render.mjs")).render(recipe);
  const { workerAt } = await import("./kit.js"), worker = new Worker(workerAt("audio/worker.mjs"), { type: "module" });
  try { return await new Promise((good, bad) => { worker.onmessage = ({ data }) => good(data); worker.onerror = () => bad(new Error("The song could not be played here.")); worker.postMessage({ id: 1, recipe }); }); } finally { worker.terminate(); }
}

export async function make(recipe) {
  if (recipe?.kind !== "music") return { problem: 'a song begins with "kind": "music"' };
  const { name = "song", ...score } = recipe, v = (await kit("audio/sfx.mjs")).validateRecipe(score);
  if (!v.ok) return { problem: v.error };
  const made = await rendered(score); if (!made.ok) return { problem: made.error };
  const plan = v.gameMusic ? (await kit("audio/game_music.mjs")).composeGameMusic(v.params) : (await kit("audio/music.mjs")).composeMusic(v.params);
  const { style, loop, intensity, mood } = v.params, heard = heardIn(made.L, made.R, v.params.tempo, loop), length = round(made.duration, 3);
  const facts = { length, tempo: heard.tempo, style, loop, bars: Math.round(made.duration / plan.barSec), ...(v.gameMusic ? { intensity } : { mood, key: plan.keyName, sections: [...new Set(plan.sections.filter((s) => s.bars).map((s) => s.name))] }),
    loudness: heard.loudness, peak: heard.peak, "can be heard": heard.loudness > -40, "too loud": heard.loud, "longest silence": heard.silence, click: heard.click, "tempo is kept": Math.abs(heard.tempo - v.params.tempo) <= 1 };
  const file = String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "song";
  return { facts, size: `${length} seconds, ${facts.bars} bars, ${heard.tempo} beats a minute, ${heard.loudness} dB`, warnings: [], show: { kind: "sound", wav: made.wav, L: made.L, loop }, files: { WAV: [`${file}.wav`, made.wav], Godot: [`${file}-godot.zip`, async () => (await import("./godot.js")).godotZip(score)] }, find: (fact) => (Object.hasOwn(facts, fact) ? facts[fact] : undefined) };
}
export const guide = () => `You write a song for a game. A song is JSON. Reply with one JSON object only, no other words.

{"kind": "music", "name": "night_drive", "style": "synthwave", "mood": "dark", "tempo": 100, "length": 24, "loop": true, "seed": 7}

- style: synthwave (night drive, neon), outrun (fast cars), dreamwave (soft, floating), chiptune (old game console, happy when fast), retro (arcade, pulsing), jazz (walking bass, brushes), calm (slow pads, farm, menu, village), boss (war drums, danger).
- calm and boss, and jazz when you give it an intensity: "intensity" is quiet, fight or last_phase, tempo 60 to 180 (left out it fits: calm 72, 96, 108; boss 96, 132, 148; jazz 84, 112, 126), and no "mood" and no "chords" is used.
- all others: "mood" is dark, neon, melancholy, driving, lofi, chill, heroic or tense; tempo 80 to 118, chiptune up to 170; "chords" 4 or 6. Every mood is in minor: fast chiptune sounds the happiest.
- length: 4 to 120 seconds. It is always made of whole bars, and a bar is 240 / tempo seconds: choose a tempo and a length that fit each other. 24 seconds is 10 bars at tempo 100.
- loop: true when it shall go on for ever. A song that loops has no beginning and no end; without loop it has intro, verse, chorus, break and outro.
- seed: another whole number is another melody.
There are no voices, no words, no real instruments and no other style: an orchestra, a guitar or a known song can not be made. Say so then.`;
export const factWords = 'length (seconds, whole bars: add "give": 1), tempo (beats a minute, heard in the sound), style, mood (not for calm and boss), intensity (calm, boss, jazz with it), loop (true or false), bars, key (like E minor), sections (a name in it: intro, verse, chorus, break, outro), "longest silence" (seconds). Every song is made equally loud, so write no line about loud or soft';
