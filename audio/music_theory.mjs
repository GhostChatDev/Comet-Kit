// Synthwave harmony, minor keys, 4-chord loops and melody that fits chords on beats 1 and 3.
import { rng, mixSeed } from "./prng.mjs";

export const NOTE_OFFSET = { C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11 };
export const MOODS = {
  dark: { root: 40, scale: [0, 2, 3, 5, 7, 8, 10], degrees: [0, 5, 2, 6], six: [0, 5, 2, 6, 3, 4] },       // E minor: i VI III VII (iv v)
  neon: { root: 45, scale: [0, 2, 3, 5, 7, 8, 10], degrees: [0, 5, 2, 6], six: [0, 5, 2, 6, 3, 1] },       // A minor
  melancholy: { root: 42, scale: [0, 2, 3, 5, 7, 8, 10], degrees: [0, 5, 3, 6], six: [0, 5, 3, 6, 2, 4] }, // F# minor: i VI IV VII (III v)
  driving: { root: 41, scale: [0, 2, 3, 5, 7, 8, 10], degrees: [0, 6, 5, 6], six: [0, 6, 5, 3, 4, 6] },    // F minor: i VII VI VII
  lofi: { root: 38, scale: [0, 2, 3, 5, 7, 9, 10], degrees: [0, 3, 5, 4], six: [0, 3, 5, 4, 2, 6] },       // D dorian: chill lofi hip hop
  chill: { root: 43, scale: [0, 2, 3, 5, 7, 8, 10], degrees: [0, 2, 5, 6], six: [0, 2, 5, 6, 3, 4] },      // G minor: warm calm loop
  heroic: { root: 48, scale: [0, 2, 3, 5, 7, 9, 10], degrees: [0, 5, 6, 4], six: [0, 5, 6, 4, 3, 6] },     // C dorian: rising battle energy
  tense: { root: 40, scale: [0, 1, 3, 5, 7, 8, 10], degrees: [0, 1, 5, 4], six: [0, 1, 5, 4, 3, 1] },      // E phrygian: suspense & stealth
};
export const NEW_MOODS = ["lofi", "chill", "heroic", "tense"];
export const STYLE_NAMES = ["synthwave", "outrun", "dreamwave", "chiptune", "jazz", "retro"];
export const MOOD_NAMES = Object.keys(MOODS);
export const SECTION_ORDER = ["intro", "verse", "chorus", "break", "chorus", "outro"];

export function noteName(midi) {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  return names[midi % 12] + (Math.floor(midi / 12) - 1);
}
export const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function buildChords(mood, styleShift = 0, chordCount = 4, style = "synthwave") {
  const m = MOODS[mood] || MOODS.dark;
  const root = m.root + styleShift;
  const degrees = chordCount === 6 ? (m.six || m.degrees) : m.degrees;
  return degrees.map((deg) => {
    const scaleIdx = deg % 7, octave = Math.floor(deg / 7);
    // Root of degree is always in the mood's scale; triad (and jazz 7th) quality comes from scale intervals.
    const rPc = (m.scale[scaleIdx] + octave * 12) % 12;
    const third = (m.scale[(scaleIdx + 2) % 7] + (scaleIdx + 2 >= 7 ? 12 : 0) - m.scale[scaleIdx] + 12) % 12;
    const fifth = (m.scale[(scaleIdx + 4) % 7] + (scaleIdx + 4 >= 7 ? 12 : 0) - m.scale[scaleIdx] + 12) % 12;
    const midi = root - 12 + rPc + octave * 12;
    const pitchClasses = [midi % 12, (midi + third) % 12, (midi + fifth) % 12];
    const triad = [midi, midi + third, midi + fifth];
    if (style === "jazz") {
      const seventh = (m.scale[(scaleIdx + 6) % 7] + (scaleIdx + 6 >= 7 ? 12 : 0) - m.scale[scaleIdx] + 12) % 12;
      pitchClasses.push((midi + seventh) % 12);
      triad.push(midi + seventh);
    }
    return { degree: deg, midi, pitchClasses, triad };
  });
}

/** Snap a MIDI note to the closest pitch in a chord. */
export function nearestChordTone(midi, chord) {
  let best = midi, bestDist = 99;
  for (const pc of chord.pitchClasses) {
    for (let oct = -2; oct <= 2; oct += 1) {
      const cand = midi - (midi % 12) + pc + oct * 12;
      const d = Math.abs(cand - midi);
      if (d < bestDist || (d === bestDist && cand > best)) { best = cand; bestDist = d; }
    }
  }
  return best;
}

function makeMotif(r, bars = 1) {
  const slots = [];
  for (let b = 0; b < bars * 8; b += 1) {
    const strong = b % 4 === 0 || b % 8 === 0 || b % 8 === 4;
    const on = strong ? r.next() < 0.88 : r.next() < 0.58;
    slots.push({ on, degree: r.int(-2, 7), oct: r.next() < 0.25 ? 12 : 0 });
  }
  return slots;
}

function melodyForBar(motif, barInChordCycle, chord, octaveLift = 0, vary = 0.12, r) {
  const base = barInChordCycle % 2 === 0 ? motif.slice(0, 8) : motif.slice(8, 16).length ? motif.slice(8, 16) : motif.slice(0, 8);
  const notes = [];
  for (let s = 0; s < 8; s += 1) {
    const slot = base[s];
    const localChange = r.next() < vary && s % 4 !== 0;
    const on = localChange ? !slot.on : slot.on;
    if (!on) continue;
    let midi = chord.midi + 24 + ((slot.degree % 7 + 7) % 7) * 2 + (slot.oct || 0) + octaveLift;
    midi = Math.max(55, Math.min(93, midi));
    const nextOn = s + 1 < 8 && (base[s + 1]?.on);
    let dur = nextOn ? 0.48 : 0.92;
    notes.push({ beat: s * 0.5, dur, midi });
  }
  // Guarantee beats 1 (beat 0) and 3 (beat 2) only sound chord tones (notes starting or sounding there).
  for (const note of notes) {
    const end = note.beat + note.dur;
    if ((note.beat < 2 && end > 0) || (note.beat < 4 && end > 2)) {
      if (note.beat === 0 || note.beat === 2 || (note.beat < 2 && end > 0) || (note.beat < 4 && end > 2)) {
        note.midi = nearestChordTone(note.midi, chord);
        if (note.beat === 0 || note.beat === 2) note.dur = Math.min(note.dur, note.beat === 0 ? 1.96 : 1.96);
      }
    }
  }
  // Trim any note that crosses into beat 2 (beat 3) so a non-chord note never overlaps beat 3.
  for (const note of notes) {
    if (note.beat < 2 && note.beat + note.dur > 2) note.dur = 2 - note.beat;
  }
  return notes;
}

/** Compose a whole arrangement. loop=true makes a seamless loop of loopBars (default 16) bars. */
export function composeMusic(recipe) {
  const bpm = recipe.tempo ?? recipe.bpm ?? 104;
  const mood = recipe.mood ?? "dark", style = recipe.style ?? "synthwave";
  const seed = recipe.seed ?? 0;
  const r = rng(mixSeed(seed, 9001));
  const shift = style === "outrun" ? 2 : style === "dreamwave" ? 5 : style === "jazz" ? 3 : style === "retro" ? 7 : 0;
  const chordCount = recipe.chords === 6 ? 6 : 4;
  const chords = buildChords(mood, shift, chordCount, style).slice(0, chordCount);
  const beatSec = 60 / bpm, barSec = beatSec * 4;
  const hasLength = typeof recipe.length === "number" && Number.isFinite(recipe.length) && recipe.length > 0;
  const defaultLoopBars = chordCount === 6 ? 12 : 16;
  const targetLength = hasLength ? recipe.length : (recipe.loop ? defaultLoopBars * barSec : 48);
  let sections;
  if (recipe.loop) {
    // A seamless loop must be a whole number of bars: snap the requested length to the nearest bar count.
    const bars = recipe.loopBars ?? Math.max(1, Math.round(targetLength / barSec));
    sections = [{ name: "loop", startBar: 0, bars, startSec: 0, durSec: bars * barSec }];
  } else {
    const totalBars = Math.max(1, Math.round(targetLength / barSec));
    const weights = [1, 2, 2, 1, 2, 1], sum = weights.reduce((a, b) => a + b, 0);
    const barsEach = weights.map((w) => Math.floor(totalBars * w / sum));
    let left = totalBars - barsEach.reduce((a, b) => a + b, 0);
    // Hand the leftover bars to the heaviest sections first so every bar of the song has music.
    const order = weights.map((w, i) => i).sort((a, b) => weights[b] - weights[a]);
    for (let i = 0; left > 0; i = (i + 1) % order.length) { barsEach[order[i]] += 1; left -= 1; }
    sections = []; let at = 0;
    SECTION_ORDER.forEach((name, i) => {
      sections.push({ name, startBar: at, bars: barsEach[i], startSec: at * barSec, durSec: barsEach[i] * barSec });
      at += barsEach[i];
    });
  }
  const totalBars = sections[sections.length - 1].startBar + sections[sections.length - 1].bars;
  // Whole-bar arrangements set their own exact duration (12 s at 80 BPM = 4 bars = 12.0 s).
  const duration = totalBars * barSec;
  const motif = makeMotif(r, 1), motifB = makeMotif(r, 1);
  const motifFull = motif.concat(motifB);
  const bass = [], lead = [], pad = [], kick = [], snare = [], hat = [];

  for (let bar = 0; bar < totalBars; bar += 1) {
    const sec = sections.find((s) => bar >= s.startBar && bar < s.startBar + s.bars);
    const chord = chords[bar % chordCount];
    const nextChord = chords[(bar + 1) % chordCount];
    const t0 = bar * barSec;
    if (style === "jazz") {
      // Walking quarter-note bass moving toward next bar's root.
      const walk = [0, chord.triad[1] - chord.triad[0], chord.triad[2] - chord.triad[0], (nextChord.triad[0] - chord.triad[0] - 1)];
      for (let b = 0; b < 4; b += 1) {
        bass.push({ time: t0 + b * beatSec, dur: beatSec * 0.9, midi: chord.triad[0] - 12 + walk[b], accent: b === 0 || b === 2 ? 1 : 0.8 });
      }
      // Syncopated jazz comping chords (7ths voiced a bit lighter).
      pad.push({ time: t0, dur: beatSec * 1.4, notes: chord.triad.map((m) => m + 12), level: 0.65 });
      pad.push({ time: t0 + beatSec * 2.5, dur: beatSec * 1.2, notes: chord.triad.map((m) => m + 12), level: 0.55 });
    } else if (style === "retro") {
      // Classic 80s arcade pulse bass + arpeggiated chord tones.
      for (let e = 0; e < 8; e += 1) {
        bass.push({ time: t0 + e * beatSec * 0.5, dur: beatSec * 0.36, midi: chord.triad[0] - 12 + (e % 2 === 1 ? 12 : 0), accent: e % 2 === 0 ? 1 : 0.78 });
      }
      pad.push({ time: t0, dur: barSec * 0.95, notes: chord.triad.map((m) => m + 12), level: 0.68 });
    } else {
      // Every eighth note of every bar has a bass note (octave drive).
      for (let e = 0; e < 8; e += 1) {
        bass.push({ time: t0 + e * beatSec * 0.5, dur: beatSec * 0.44, midi: chord.triad[0] - 12 + (e % 2 === 1 ? 12 : 0), accent: e % 2 === 0 ? 1 : 0.85 });
      }
      // Pad: soft wide chord held for the bar (skip on break's quiet bars half-time).
      pad.push({ time: t0, dur: barSec * 1.02, notes: chord.triad.map((m) => m + 12), level: sec.name === "break" ? 0.8 : sec.name === "intro" ? 0.6 : 0.75 });
    }
    const drumsOn = sec.name !== "intro" || bar >= 2;
    const breakQuiet = sec.name === "break" && bar % sec.bars < sec.bars - 1;
    const swing = style === "jazz" ? beatSec * 0.16 : 0;
    if (drumsOn) {
      for (let b = 0; b < 4; b += 1) {
        if (style === "jazz") {
          if (b === 0 || b === 2) kick.push({ time: t0 + b * beatSec, vel: 0.65 });
          if (b === 1 || b === 3) snare.push({ time: t0 + b * beatSec, vel: 0.55 });
        } else {
          if (!breakQuiet || b === 0) kick.push({ time: t0 + b * beatSec, vel: 1 });
          if (b === 1 || b === 3) snare.push({ time: t0 + b * beatSec, vel: breakQuiet ? 0.6 : 1 });
        }
      }
      if (style === "jazz") {
        // Ride / brush pattern: ding-ding-a-ding with triplet swing on the "a".
        hat.push({ time: t0, vel: 0.85 });
        hat.push({ time: t0 + beatSec, vel: 0.9 });
        hat.push({ time: t0 + beatSec * 1.5 + swing, vel: 0.55 });
        hat.push({ time: t0 + beatSec * 2, vel: 0.85 });
        hat.push({ time: t0 + beatSec * 3, vel: 0.9 });
        hat.push({ time: t0 + beatSec * 3.5 + swing, vel: 0.55 });
      } else {
        for (let e = 0; e < 8; e += 1) hat.push({ time: t0 + e * beatSec * 0.5, vel: e % 2 ? 0.9 : 0.45 });
      }
    }
    // Lead melody repeats; chorus and intro have it, break gets a sparser restatement.
    const sparse = sec.name === "break" || (sec.name === "intro" && bar % 2 === 1);
    const barNotes = melodyForBar(motifFull, bar, chord, sec.name === "chorus" ? 12 : 0, sec.name === "chorus" ? 0.22 : 0.12, r);
    for (const n of barNotes) {
      if (sparse && Math.round(n.beat * 2) % 2 !== 0) continue;
      const isOffbeat = Math.round(n.beat * 2) % 2 === 1;
      const swungAt = t0 + n.beat * beatSec + (isOffbeat ? swing : 0);
      lead.push({ time: swungAt, beatInBar: n.beat, bar, dur: n.dur * beatSec, midi: n.midi, vel: sec.name === "chorus" ? 1 : 0.85 });
    }
  }
  return { bpm, tempo: bpm, mood, style, seed, minor: true, keyName: noteName(chords[0].midi).replace(/\d/, "") + " minor", chords, sections, duration, barSec, beatSec, bass, lead, pad, kick, snare, hat, loop: !!recipe.loop };
}
