// The words a person recipe may use. This one table is read by the reader, by the instruction for an AI and by the tests.
// word: what it is, said so that an AI draws the right thing.
export const BODY = { woman: "a grown woman", man: "a grown man", child: "a child of about seven" };
export const BUILD = { normal: "", slim: "narrow", strong: "broad shoulders, thick arms", stout: "a round belly" };
export const HAIR = { none: "bald", short: "short, falling forward", part: "short, swept to one side", quiff: "short, up at the front", curls: "tight curls", ponytail: "a high tail", bun: "a knot at the back", bob: "to the chin", long: "over the shoulders" };
export const BEARD = { short: "close to the jaw", full: "long and thick", moustache: "" };
export const HAT = { cap: "a cap with a bill", "backwards cap": "", beanie: "a knitted hat", "hard hat": "for building", "straw hat": "a wide brim", "chef hat": "tall and pleated", helmet: "a bicycle helmet", "uniform cap": "", "wizard hat": "tall and pointed", crown: "" };
export const TOP = { shirt: "with a collar and buttons", tee: "", tank: "bare shoulders", sweater: "thick, with a hem", hoodie: "a hood on the back and a pocket", bare: "nothing, for a man only" };
export const SLEEVES = { none: "", short: "", rolled: "to the elbow", long: "" };
export const PATTERN = { plain: "", stripes: "", checks: "" };
export const OVER = { vest: "open, no sleeves", jacket: "open, to the hips", coat: "open, to the knees", apron: "with a bib", cape: "down the back", braces: "two straps over the shoulders" };
export const LEGS = { trousers: "", shorts: "", leggings: "close to the leg", skirt: "to the knee", "long skirt": "to the ankle" };
export const SHOES = { sneakers: "", shoes: "", boots: "", "high boots": "to the knee", bare: "bare feet" };
export const BAG = { backpack: "", satchel: "at the hip", "box bag": "a big square bag for food", quiver: "arrows on the back" };
export const GLASSES = { square: "", round: "" };
export const THING = {
  sword: "", dagger: "", axe: "", hammer: "", spear: "", staff: "with a crystal", bow: "", shield: "left hand only", wrench: "", fork: "for hay", torch: "a lamp", pan: "with an egg", cup: "", bottle: "", phone: "",
  books: "left hand only", apple: "", case: "a handbag or briefcase", toolbox: "", balloon: "on a string", ball: "",
};
export const ONLY_LEFT = ["shield", "books"];

// The places of a recipe that hold one dressed thing: [its words, its usual colour, its usual second colour].
export const PLACES = {
  hair: [HAIR, "#5a3a26"], beard: [BEARD, null], glasses: [GLASSES, "#2a2630"], hat: [HAT, "#b8443a", "#ece7de"],
  top: [TOP, "#4f7f86", "#ece7de"], over: [OVER, "#7a4b32", "#c9a25a"], legs: [LEGS, "#3f4c66", "#2a2630"], shoes: [SHOES, "#6a4630", "#2a2630"],
  bag: [BAG, "#8a5a36", "#c9a25a"], left: [THING, "#8a5f3c", "#b9c2cc"], right: [THING, "#8a5f3c", "#b9c2cc"],
};
/** The usual word where a place is filled but its style is left out. */
export const USUAL = { hair: "short", beard: "short", glasses: "round", hat: "cap", top: "shirt", over: "jacket", legs: "trousers", shoes: "shoes", bag: "backpack" };
