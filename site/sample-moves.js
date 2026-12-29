// The move recipes of the game sample (sample.html): change a number here and reload.
// Time is in steps (60 a second), reach and height in hero body heights. See SAMPLE.md.
export const STEPS_PER_SECOND = 60;

export const MOVES = {
  jab: { windup: 8, active: 4, recover: 13, reach: 0.95, damage: 1, height: 0.6 },
  shove: { windup: 19, active: 5, recover: 23, reach: 1.15, damage: 2, height: 0.48 },
  swing: { windup: 46, active: 5, recover: 37, reach: 1.18, damage: 1, height: 0.68 }, // the foe's
};

// A press opens the guard for `open` steps. Any press during the `rest` that follows starts it again.
export const GUARD = { open: 13, rest: 27 };

export const HERO = { health: 4, speed: 1.1, stun: 21 };

// The foe covers itself, except while it recovers from a swing or reels from a blocked one.
export const FOE = { health: 9, speed: 0.55, reel: 62, waitLeast: 36, waitMost: 84 };

export const ROOM = { left: 0.42, right: 3.58, heroStart: 0.95, foeStart: 2.95, apart: 0.64 };
