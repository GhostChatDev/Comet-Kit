// Read what the hero maker understands, and report its result honestly.
// Small deterministic vocabulary list matching heroFromWords; no DOM and no network.
const KNOWN_WORDS = new Set([
  "a", "an", "the", "and", "or", "with", "without", "in", "on", "of", "its", "their",
  "hero", "girl", "boy", "man", "woman", "person",
  "knight", "warrior", "paladin", "wizard", "mage", "sorcerer", "witch",
  "robot", "mech", "android", "hat", "adventurer", "explorer", "archer", "ranger", "ninja", "farmer", "pirate", "captain", "wizard", "cape", "cloak", "hair", "helmet",
  "big", "huge", "tall", "giant", "small", "tiny", "short", "little",
  "red", "crimson", "orange", "yellow", "gold", "green", "emerald", "blue", "navy", "cyan",
  "purple", "violet", "pink", "brown", "black", "white", "grey", "gray", "silver", "teal",
]);

/** Empty input and unknown words, preserving the words the owner typed. */
export function readHeroInput(text = "") {
  const raw = String(text ?? "");
  const list = raw.trim().toLowerCase().split(/[^a-z]+/).filter(Boolean);
  return {
    empty: list.length === 0,
    unknown: [...new Set(list.filter((word) => !KNOWN_WORDS.has(word)))],
  };
}

/** Plain result text. Unknown words are explicitly named; empty input never claims a build. */
export function heroBuildMessage(recipe, input) {
  if (input.empty) return "The box is empty. Type some words, like 'small blue robot', then tap Make hero.";
  const prefix = `Made "${recipe.name}".`;
  if (input.unknown.length) return `${prefix} Didn't understand: ${input.unknown.map((w) => (w.length > 20 ? `${w.slice(0, 20)}...` : w)).join(", ")}. Saved on this device.`;
  return `${prefix} Made from your words. Saved on this device. Watch the 4 walk loops below.`;
}
