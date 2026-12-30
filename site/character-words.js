// Words -> a small 3D hero recipe (RECIPES.md format). Pure and deterministic: same words,
// same recipe. Unknown words still make the default hero.

export const HERO_SIZE = [32, 32, 40];

export const COLOURS = {
  red: "#b5402f", crimson: "#9e2b25", orange: "#d9822b", yellow: "#e8c547", gold: "#d4a72c",
  green: "#5c8f3e", emerald: "#2f8a5b", blue: "#3f6fa8", navy: "#2c4a7c", cyan: "#45b8c9",
  purple: "#7d5ba6", violet: "#7d5ba6", pink: "#d98ba0", brown: "#7a5230", black: "#26262b",
  white: "#ede6d6", grey: "#8b8f94", gray: "#8b8f94", silver: "#b8bec8", teal: "#2f8a8a",
};

const BASE_PALETTE = {
  main: "#3f6fa8", trim: "#e8c547", skin: "#e6b88a", hair: "#5a3822",
  dark: "#2b2b33", metal: "#b8bec8", cape: "#b5402f", wood: "#7a5230", glow: "#7ef0ff",
};

function has(list, ...words) { return words.some((w) => list.includes(w)); }

function pickColour(list, fallback) {
  for (const word of list) if (COLOURS[word]) return COLOURS[word];
  return fallback;
}

/**
 * Build a hero from plain words. pose is optional ("idle" or a small object override such
 * as { bob: 0 }); the standing recipe has no "in" tags so it works in every state.
 */
export function heroFromWords(text = "", pose = "idle") {
  const list = String(text ?? "").toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const isKnight = has(list, "knight", "warrior", "paladin");
  const isWizard = has(list, "wizard", "mage", "sorcerer", "witch");
  const isRobot = has(list, "robot", "mech", "android");
  const big = has(list, "big", "huge", "tall", "giant");
  const small = !big && has(list, "small", "tiny", "short", "little");
  const wantHat = has(list, "hat", "wizard") || isWizard;
  const wantCape = has(list, "cape", "cloak") || isKnight || isWizard;
  const longHair = has(list, "hair") || (!isRobot && !isKnight && !wantHat);

  // "red cape" colours the cape; the first other colour word colours the body.
  const capeAt = list.findIndex((w, i) => COLOURS[w] && /^(cape|cloak)$/.test(list[i + 1] || ""));
  const bodyWord = list.find((w, i) => COLOURS[w] && i !== capeAt);
  const mainHex = COLOURS[bodyWord] || (isRobot ? "#8b98a8" : isKnight ? "#b8bec8" : BASE_PALETTE.main);
  const capeHex = COLOURS[list[capeAt]] || (mainHex === BASE_PALETTE.cape ? "#2c4a7c" : BASE_PALETTE.cape);
  const palette = { ...BASE_PALETTE, main: mainHex, cape: capeHex };
  if (isRobot) { palette.skin = palette.metal; palette.hair = "#8b98a8"; if (capeAt < 0) palette.cape = "#45b8c9"; }
  if (isKnight) { palette.skin = "#d9dee6"; palette.hair = "#b8bec8"; }

  const w = big ? 10 : small ? 6 : 8;          // torso width
  const tx = 16 - w / 2;
  const torsoH = big ? 10 : small ? 8 : 9;
  const legH = 14 - torsoH;                    // leg top meets torso bottom at z 14 (torso = 14..14+torsoH)
  const bob = typeof pose === "object" && pose && Number.isInteger(pose.bob) ? pose.bob : 0;

  const parts = [
    // Chest and hips are each two halves, so the walk can twist shoulders against hips.
    ...[["l", tx], ["r", 16]].flatMap(([side, x]) => [
      { name: `hips_${side}`, shape: "box", at: [x, 13, 14 + bob], size: [w / 2, 6, 3], colour: "main" },
      { name: `chest_${side}`, shape: "box", round: 1, at: [x, 13, 17 + bob], size: [w / 2, 6, torsoH - 3], colour: "main" },
    ]),
    { name: "belt", shape: "box", at: [tx, 12, 14 + bob], size: [w, 8, 1], colour: "trim" }, // one cell round the hips
    { name: "head", shape: "box", round: 2, at: [12, 12, 23 + bob], size: [8, 7, 7], colour: "skin" },
  ];
  if (isRobot && !wantHat && !(isKnight && isWizard)) { // a hat would hide it
    parts.push({ name: "antenna", shape: "box", at: [15, 15, 30 + bob], size: [2, 2, 4], colour: "metal" });
    parts.push({ name: "tip", shape: "sphere", at: [14, 14, 33 + bob], size: [4, 4, 3], colour: "glow", glow: true });
  }
  parts.push(
    { name: "eye_l", shape: "box", at: [13, 17, 26 + bob], size: [2, 2, 2], colour: isRobot ? "glow" : "dark" },
    { name: "eye_r", shape: "box", at: [17, 17, 26 + bob], size: [2, 2, 2], colour: isRobot ? "glow" : "dark" },
  );
  if (!isRobot && !isKnight) parts.push({ name: "mouth", shape: "box", at: [15, 18, 24 + bob], size: [2, 1, 1], colour: "#8a3f38" });
  if (isKnight) {
    parts.push({ name: "helm", shape: "box", round: 1, at: [11, 11, 27 + bob], size: [10, 9, 4], colour: "metal" });
    parts.push({ name: "crest", shape: "box", at: [15, 11, 31 + bob], size: [2, 8, 2], colour: "cape" });
  } else if (wantHat) {
    parts.push({ name: "brim", shape: "box", at: [10, 10, 29 + bob], size: [12, 12, 2], colour: "main" });
    parts.push({ name: "hat_top", shape: "cone", along: "z", at: [12, 12, 31 + bob], size: [8, 8, isWizard ? 8 : 5], colour: "main" });
  } else {
    parts.push({ name: "hair_top", shape: "box", round: 1, at: [11, 11, 29 + bob], size: [10, 8, 2], colour: "hair" });
  }
  // Standing legs and arms (used as idle and as the template the walk frames are made from).
  // Each limb has two bones so the walk can bend it at the knee and elbow.
  for (const [side, legX, armX] of [["l", 12, tx - 3], ["r", 17, tx + w]]) {
    parts.push(
      { name: `leg_${side}`, shape: "box", round: 1, at: [legX, 13, 9], size: [3, 5, 5], colour: "dark" },
      { name: `shin_${side}`, shape: "box", round: 1, at: [legX, 13, 3], size: [3, 4, 6], colour: "dark" },
      { name: `boot_${side}`, shape: "box", round: 1, at: [legX, 14, 0], size: [3, 6, 3], colour: isRobot ? "metal" : "wood" },
      { name: `arm_${side}`, shape: "box", round: 1, at: [armX, 14, 19 + bob], size: [3, 4, 5], colour: "main" },
      { name: `fore_${side}`, shape: "box", round: 1, at: [armX, 14, 15 + bob], size: [3, 4, 4], colour: "main" },
      { name: `hand_${side}`, shape: "box", round: 1, at: [armX, 14, 13 + bob], size: [3, 4, 2], colour: "skin" },
    );
  }
  if (isWizard) {
    parts.push({ name: "staff", shape: "box", at: [5, 14, 3], size: [2, 2, 24], colour: "wood" });
    parts.push({ name: "orb", shape: "sphere", at: [4, 13, 26], size: [4, 4, 4], colour: "glow", glow: true });
  }
  if (wantCape) {
    parts.push({ name: "cape", shape: "box", at: [11, 11, 10 + bob], size: [10, 3, 14], colour: "cape" });
  } else if (longHair) {
    parts.push({ name: "hair", shape: "box", at: [12, 11, 20 + bob], size: [8, 3, 10], colour: "hair" });
  }
  return {
    name: isWizard ? "wizard_hero" : isKnight ? "knight_hero" : isRobot ? "robot_hero" : "hero",
    size: [...HERO_SIZE], palette, parts, fps: 10,
  };
}
