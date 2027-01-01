// Whose cut of clothes a part is. A part says it in `seed`; an older hero says it in its name.
// New kinds go at the end: saved heroes hold the number.
export const KINDS = ["hero", "knight", "wizard", "robot", "adventurer", "archer", "ninja", "farmer", "pirate"];
// Ten more, after those: their numbers go on from there. Their boxes are in block-more.js.
export const MORE_KINDS = ["viking", "samurai", "princess", "astronaut", "doctor", "chef", "skater", "police", "grandpa", "grandma"];
export const ALL_KINDS = [...KINDS, ...MORE_KINDS];
