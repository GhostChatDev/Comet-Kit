// The five game sounds and three choices for each, all made by math (see sfx.mjs).
export const CHOICES = {
  step: { title: "Step", options: [
    { name: "Soft grass", recipe: { kind: "footstep", surface: "grass", weight: 0.5, grit: 0.5, seed: 11 } },
    { name: "Stone path", recipe: { kind: "footstep", surface: "stone", weight: 0.6, grit: 0.4, seed: 12 } },
    { name: "Wood floor", recipe: { kind: "footstep", surface: "wood", weight: 0.7, grit: 0.2, seed: 13 } },
  ] },
  jump: { title: "Jump", options: [
    { name: "Light hop", recipe: { kind: "jump", pitch: 420, slide: 2, spring: 0.1, seed: 21, length: 0.35 } },
    { name: "Springy", recipe: { kind: "jump", pitch: 300, slide: 2.6, spring: 0.8, seed: 22, length: 0.55 } },
    { name: "Heavy leap", recipe: { kind: "jump", pitch: 180, slide: 1.8, spring: 0.2, seed: 23, length: 0.5 } },
  ] },
  swing: { title: "Swing", options: [
    { name: "Quick blade", recipe: { kind: "sword", weight: "light", material: "steel", swing: 0.9, ring: 0.2, seed: 31, length: 0.45 } },
    { name: "Big steel", recipe: { kind: "sword", weight: "heavy", material: "steel", swing: 0.7, ring: 0.5, seed: 32, length: 1 } },
    { name: "Magic blade", recipe: { kind: "sword", weight: "medium", material: "magic", swing: 0.7, ring: 0.8, seed: 33, length: 1.1 } },
  ] },
  hit: { title: "Hit", options: [
    { name: "Thud", recipe: { kind: "explosion", size: 0.2, length: 0.5, rumble: 0.2, seed: 41 } },
    { name: "Shield clang", recipe: { kind: "shield", metal: 560, clang: 0.9, tail: 0.25, seed: 42, length: 0.5 } },
    { name: "Wood knock", recipe: { kind: "footstep", surface: "wood", weight: 1, grit: 0.8, seed: 43, length: 0.3 } },
  ] },
  coin: { title: "Coin", options: [
    { name: "Classic", recipe: { kind: "coin", pitch: 1, sparkle: 0.5, ring: 0.5, seed: 51, length: 0.6 } },
    { name: "Bright", recipe: { kind: "coin", pitch: 1.5, sparkle: 0.9, ring: 0.7, seed: 52, length: 0.7 } },
    { name: "Deep gold", recipe: { kind: "coin", pitch: 0.7, sparkle: 0.3, ring: 1.2, seed: 53, length: 0.9 } },
  ] },
};

export const STORAGE_KEY = "comet.sounds";

/** The saved picks as { sound: 0..2 }; anything unknown or broken is left out. */
export function readPicks(text) {
  let saved;
  try { saved = JSON.parse(text); } catch { return {}; }
  return Object.fromEntries(Object.entries(CHOICES)
    .filter(([key, { options }]) => Number.isInteger(saved?.[key]) && saved[key] >= 0 && saved[key] < options.length)
    .map(([key]) => [key, saved[key]]));
}
