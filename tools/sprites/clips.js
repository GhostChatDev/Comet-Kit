// Every row of the sheets: its pictures, whether it goes round, and how the loose cloth behaves in it.
// at: when in the move each picture is taken; ticks: how many steps of 1/60 s it stands. Time is not cut into equal parts:
// a body hangs at the top of a jump, falls ever faster, and is struck at once. No `at`: evenly. strike and action: beatsOf() in actions.js.
// cloth(u): how far a cape streams back (radians), how far it swings aside, how strong its ripple is.
const TAU = Math.PI * 2, bump = (u, at, wide) => Math.exp(-(((u - at) / wide) ** 2));
const calm = (u) => ({ back: 0.03 + 0.02 * Math.sin(TAU * u), side: 0.02 * Math.sin(TAU * u + 1), wave: 0.012, turn: u });
export const SHEETS = {
  base: [
    { clip: "idle", at: [0, 0.2, 0.4, 0.5, 0.52, 0.76], ticks: [42, 42, 26, 6, 48, 50], blink: 3, loop: true, cloth: calm },
    { clip: "walk", frames: 8, loop: true, cloth: (u) => ({ back: 0.17 + 0.05 * Math.sin(2 * TAU * u - 0.9), side: 0.075 * Math.sin(TAU * u - 0.8), wave: 0.022, turn: u }) },
    { clip: "strike", frames: 8, loop: false, cloth: (u) => ({ back: 0.03 + 0.42 * bump(u, 0.52, 0.16) - 0.06 * bump(u, 0.85, 0.12), side: -0.16 * bump(u, 0.34, 0.14) + 0.2 * bump(u, 0.62, 0.16), wave: 0.02, turn: u }) },
  ],
  more: [
    { clip: "run", at: [0.031, 0.156, 0.281, 0.406, 0.531, 0.656, 0.781, 0.906], ticks: Array(8).fill(5), loop: true, cloth: (u) => ({ back: 0.5 + 0.1 * Math.sin(2 * TAU * u - 1.1), side: 0.08 * Math.sin(TAU * u - 1), wave: 0.05, turn: u }) },
    { clip: "jump", at: [0.08, 0.17, 0.27, 0.37, 0.5, 0.65, 0.8, 0.92], ticks: [2, 3, 2, 5, 9, 5, 5, 6], loop: false, cloth: (u) => ({ back: 0.05 - 0.05 * bump(u, 0.35, 0.12) + 0.55 * bump(u, 0.68, 0.17), side: 0, wave: 0.03, turn: u }) },
    { clip: "hurt", at: [0.16, 0.3, 0.6, 0.85], ticks: [2, 7, 6, 6], loop: false, cloth: (u) => ({ back: 0.03 - 0.1 * bump(u, 0.3, 0.2) + 0.22 * bump(u, 0.7, 0.2), side: 0.08 * bump(u, 0.5, 0.3), wave: 0.015, turn: u }) },
    { clip: "fall", at: [0.1, 0.21, 0.32, 0.43, 0.53, 0.62, 0.72, 1], ticks: [3, 6, 5, 4, 3, 3, 5, 24], loop: false, cloth: (u) => ({ back: 0.03 * (1 - u) + 0.2 * bump(u, 0.35, 0.2), side: 0, wave: 0.02 * (1 - u), turn: u }) },
    { clip: "cheer", at: [0, 0.14, 0.25, 0.36, 0.5, 0.64, 0.75, 0.86], ticks: [9, 3, 12, 4, 9, 3, 12, 4], loop: true, cloth: (u) => ({ back: 0.07 + 0.05 * Math.sin(2 * TAU * u), side: 0.05 * Math.sin(TAU * u), wave: 0.02, turn: u }) },
    { clip: "action", frames: 8, loop: true, cloth: (u) => ({ back: 0.05 - 0.05 * bump(u, 0.3, 0.12) + 0.34 * bump(u, 0.62, 0.14), side: 0.08 * bump(u, 0.7, 0.2), wave: 0.018, turn: u }) },
  ],
};
export const VIEWS = [["down", 0], ["down_left", -45], ["left", -90], ["up_left", -135], ["up", 180], ["up_right", 135], ["right", 90], ["down_right", 45]];
