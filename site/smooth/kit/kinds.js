// What each kind is when nothing else is said: its body, head, tail, colours and things.
import { CREATURES } from "./creatures.js";

export { CREATURES };
export const ANIMALS = {
  dragon: { body: "scaly", tail: "heavy", main: "#2fa6a4", second: "#f79343", belly: "#f7e2ae", height: 1.2, wings: "skin", horns: true, spikes: true },
  dinosaur: { body: "scaly", tail: "spiked", main: "#63ad45", second: "#f2b43a", height: 1.3, spikes: true },
  cat: { body: "soft", tail: "cat", main: "#f59a3f", second: "#2f7fd6", height: 0.9, stripes: true, scarf: true, bell: true },
  dog: { body: "four", tail: "dog", main: "#d89650", second: "#d8433a", height: 0.9, scarf: true, dark: "#8a5430" },
  bear: { body: "soft", tail: "stub", main: "#9c6238", second: "#3f9e6a", height: 1.3, chub: 1.16 },
  rabbit: { body: "soft", tail: "puff", main: "#d6cdc6", second: "#8a63d2", height: 0.8, feet: 1.35, scarf: true },
  fox: { body: "four", tail: "brush", main: "#e9702a", second: "#2f7fd6", height: 0.85, dark: "#4a2318" },
  bird: { body: "bird", tail: "none", main: "#3c9be0", second: "#f2b43a", height: 0.8 },
};

export const PEOPLE = {
  knight: { main: "#1e58c0", second: "#cf3a36", height: 1.4, sword: true, shield: true, cape: true },
  wizard: { main: "#5a3fae", second: "#d8a23c", height: 1.6, staff: true, hat: "wizard", legs: 1.12 },
  ninja: { main: "#2b3452", second: "#d0393f", height: 1.5, cutlass: true },
  pirate: { main: "#f2ead8", second: "#c03a34", height: 1.6, cutlass: true, hat: "tricorn", legs: 1.08 },
  princess: { main: "#f27fb4", second: "#b18ae6", height: 1.4, wand: true, crown: true },
  farmer: { main: "#d8503c", second: "#3f68ae", height: 1.6, fork: true, hat: "straw", legs: 1.08 },
  astronaut: { main: "#eceef4", second: "#f0762a", height: 1.7, backpack: true },
  kid: { main: "#35a2d8", second: "#ee6a50", height: 1.2, legs: 0.9, head: 1.06 },
};

export const KINDS = [...Object.keys(ANIMALS), ...Object.keys(PEOPLE), ...Object.keys(CREATURES)];

/** What a wish may ask that some creatures have no place for, and how that is said. */
const REFUSABLE = {
  legs: "long or short legs", legCount: "another count of legs", tail: "tail", noTail: "no tail", scarf: "scarf", cape: "cape", backpack: "backpack", beard: "beard",
};

/** The keys of a wish that make no sense on this kind, each with its words. */
export function refusals(wish) {
  // A beard is for a person's face.
  const no = [...(CREATURES[wish.kind]?.no ?? []), ...(Object.hasOwn(PEOPLE, wish.kind) ? [] : ["beard"])];
  const asked = {
    legs: (wish.legs ?? 1) !== 1, legCount: wish.legCount !== undefined, tail: wish.tail === "long" || wish.tail === "short",
    noTail: wish.tail === false, scarf: wish.scarf === true, cape: wish.cape === true, backpack: wish.backpack === true, beard: wish.beard === true,
  };
  return Object.entries(REFUSABLE).filter(([key]) => asked[key] && no.includes(key)).map(([key, words]) => ({ key: key === "noTail" ? "tail" : key, words }));
}

/** How much room a head leaves for a hat between its ears, in the head's own measure. */
export const BETWEEN = { cat: 0.29, fox: 0.28, bear: 0.33, dog: 0.4, rabbit: 0.43, dragon: 0.42, dinosaur: 0.4 };

/** Changes that may be asked of any kind: each is tried on every kind by the tests. */
export const CHANGES = [
  { head: 1.2 }, { head: 0.85 }, { chub: 1.3 }, { chub: 0.75 }, { legs: 1.35 }, { legs: 0.75 }, { size: 2.5 }, { age: "baby" }, { age: "old" },
  { mood: "cute" }, { mood: "scary" }, { mood: "angry" }, { mood: "happy" }, { mood: "sleepy" }, { bigEyes: true }, { oneEye: true },
  { wings: "skin" }, { wings: "feather" }, { wings: "bee" }, { wings: false }, { horns: true }, { spikes: true }, { tail: "long" }, { tail: "short" }, { tail: false },
  { stripes: true }, { spots: true }, { hat: "wizard" }, { hat: "top" }, { hat: "straw" }, { hat: "cap" }, { hat: "tricorn" }, { crown: true }, { scarf: true },
  { cape: true }, { glasses: true }, { sword: true }, { shield: true }, { staff: true }, { wand: true }, { beard: true }, { bow: true }, { backpack: true }, { seed: 3 }, { legCount: 4 }, { legCount: 2 },
  { colours: { main: "#d8342c", second: "#f4f1ea", belly: "#e9b23a", eyes: "#8a4fc9", wings: "#e9b23a", horns: "#33333d", hat: "#3f9e4a", cape: "#2f78d0", hair: "#e8b84a", scarf: "#ee6fa8" } },
];
