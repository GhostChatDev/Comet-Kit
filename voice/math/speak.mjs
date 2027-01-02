// A voice from numbers alone: no recording, no model, nothing to download. Same text, same wave.
// Written words (normal.mjs) to sounds (say.mjs, phones.mjs), sounds to curves (timing.mjs, tracks.mjs), curves to a wave (wave.mjs).
import { alive, MOODS, room } from "./feel.mjs";
import { atRate, level } from "./level.mjs";
import { spoken } from "./normal.mjs";
import { phones } from "./phones.mjs";
import { lengths } from "./timing.mjs";
import { curves, STEP } from "./tracks.mjs";
import { wave } from "./wave.mjs";

export const MOST = 400; // letters

// How each speaker differs: height, throat, and how much higher the formants of a smaller head are.
export const WAYS = {
  her: { high: 196, open: 0.58, tilt: 0.35, air: 0.03, flat: false, size: 1.15, scale: [1.13, 1.16, 1.16], pace: 1 },
  him: { high: 108, open: 0.5, tilt: 0.25, air: 0.012, flat: false, size: 1, scale: [1, 1, 1], pace: 1 },
  robot: { high: 124, open: 0.42, tilt: 0.15, air: 0.004, flat: true, size: 1.04, scale: [1.04, 1.04, 1.04], pace: 0.95 },
  child: { high: 272, open: 0.58, tilt: 0.28, air: 0.03, flat: false, size: 1.25, scale: [1.24, 1.27, 1.25], pace: 0.97 },
  boy: { high: 232, open: 0.54, tilt: 0.24, air: 0.022, flat: false, size: 1.18, scale: [1.16, 1.17, 1.16], pace: 1 },
  giant: { high: 74, open: 0.46, tilt: 0.24, air: 0.015, flat: false, size: 0.92, scale: [0.88, 0.87, 0.9], pace: 0.84 },
  mouse: { high: 322, open: 0.58, tilt: 0.24, air: 0.02, flat: false, size: 1.27, scale: [1.27, 1.3, 1.28], pace: 0.98 },
};
// "a *very* big dragon": the word between the stars is said with weight.
function weighty(text) {
  const heavy = new Set(); let clean = "";
  for (const [i, part] of text.split("*").entries()) { const from = spoken(clean).length; clean += part; if (i % 2) for (let k = from; k < spoken(clean).length; k++) heavy.add(k); }
  return { clean, heavy };
}

export function speak(text, o = {}) {
  const way = o.way ?? WAYS[o.kind ?? "her"] ?? WAYS.her, pace = Math.min(2, Math.max(0.5, Number(o.pace) || 1)) * way.pace, rate = Math.min(96000, Math.max(8000, Math.round(Number(o.rate) || 44100)));
  const mood = o.feeling && MOODS[o.feeling], said = String(text ?? "").slice(0, MOST), { clean, heavy } = mood ? weighty(said) : { clean: said, heavy: undefined };
  const words = spoken(clean), row = lengths(phones(words), mood ? pace * mood.pace : pace, mood, heavy);
  if (!row.length) return { wave: new Float64Array(0), rate, seconds: 0, words: [] };
  const c = curves(row, mood ? (way.scale.map((x, k) => x * (k < 2 ? mood.smile : 1))) : way.scale, mood);
  if (mood) alive(c, row.map((x) => x.rest), STEP);
  const dry = atRate(wave(c, way, mood), rate), w = level(mood ? room(dry, rate, mood.room) : dry, rate), seconds = w.length / rate;
  return { wave: w, rate, seconds, words: c.words.map((x) => ({ at: x.at, to: Math.min(x.to, seconds), text: words[x.word].text })) };
}
