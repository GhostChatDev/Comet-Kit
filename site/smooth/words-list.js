// The words that are understood, and what each one means.
const spread = (value, ...words) => words.map((w) => [w, value]);

export const KIND_WORDS = new Map([
  ...spread({ kind: "dragon" }, "dragon", "drake", "wyvern"),
  ...spread({ kind: "dinosaur" }, "dinosaur", "dino", "trex", "raptor"),
  ...spread({ kind: "cat" }, "cat", "kitty"), ["kitten", { kind: "cat", age: "baby" }],
  ...spread({ kind: "dog" }, "dog", "doggy", "hound"), ["puppy", { kind: "dog", age: "baby" }], ["pup", { kind: "dog", age: "baby" }],
  ...spread({ kind: "bear" }, "bear", "teddy"), ["cub", { kind: "bear", age: "baby" }],
  ...spread({ kind: "rabbit" }, "rabbit", "bunny", "hare"), ...spread({ kind: "fox" }, "fox", "vixen"),
  ["bird", { kind: "bird" }], ["chick", { kind: "bird", age: "baby" }],
  ["knight", { kind: "knight" }], ["king", { kind: "knight", crown: true }],
  ...spread({ kind: "wizard" }, "wizard", "mage", "witch", "sorcerer"), ["ninja", { kind: "ninja" }], ["pirate", { kind: "pirate" }],
  ...spread({ kind: "princess" }, "princess", "queen"), ["farmer", { kind: "farmer" }], ...spread({ kind: "astronaut" }, "astronaut", "spaceman"),
  ...spread({ kind: "kid" }, "kid", "child", "boy", "girl", "person"),
  ...spread({ kind: "frog" }, "frog", "toad"), ["tadpole", { kind: "frog", age: "baby" }],
  ["penguin", { kind: "penguin" }], ...spread({ kind: "fish" }, "fish", "goldfish"), ["octopus", { kind: "octopus" }],
  ...spread({ kind: "bee" }, "bee", "bumblebee"), ...spread({ kind: "turtle" }, "turtle", "tortoise"),
  ...spread({ kind: "slime" }, "slime", "blob", "jelly"), ...spread({ kind: "ghost" }, "ghost", "phantom"),
  ...spread({ kind: "mushroom" }, "mushroom", "toadstool"), ...spread({ kind: "tree spirit" }, "tree", "treant"),
  ...spread({ kind: "robot" }, "robot", "bot"), ...spread({ kind: "alien" }, "alien", "martian"),
  ...spread({ kind: "monster" }, "monster", "beast"),
]);

export const COLOURS = new Map(Object.entries({
  red: "#d8342c", blue: "#2f78d0", green: "#3f9e4a", yellow: "#f2c93a", orange: "#f08a2e", purple: "#8a4fc9", violet: "#8a4fc9", pink: "#f07ab0",
  black: "#33333d", white: "#f4f1ea", grey: "#9aa0ab", gray: "#9aa0ab", brown: "#8a5a34", gold: "#e9b23a", golden: "#e9b23a", silver: "#c6d0dd",
  teal: "#2fa6a4", turquoise: "#2fc4b2", cyan: "#38c6e0", lime: "#8ccf3a", navy: "#23356e", crimson: "#b8202e", scarlet: "#d8342c",
  beige: "#e8d3a8", cream: "#f2dfb8", tan: "#d2a676", ginger: "#e8802e", blond: "#e8b84a", blonde: "#e8b84a",
}));

/** Words before a colour that change it: [how much lighter]. */
export const TONES = new Map([["dark", -0.17], ["deep", -0.14], ["light", 0.17], ["pale", 0.2], ["bright", 0.06]]);

/** Things that can be asked for and coloured: the flag they set and the colour they take. */
export const THINGS = new Map([
  ...spread({ thing: "wings", colour: "wings" }, "wings", "wing", "winged"),
  ...spread({ thing: "horns", colour: "horns" }, "horn", "horns", "horned"),
  ...spread({ thing: "hat", colour: "hat" }, "hat", "cap"), ...spread({ thing: "crown", colour: "crown" }, "crown", "tiara"),
  ["scarf", { thing: "scarf", colour: "scarf" }], ...spread({ thing: "cape", colour: "cape" }, "cape", "cloak"),
  ...spread({ thing: "glasses", colour: "glasses" }, "glasses", "spectacles"),
  ...spread({ thing: "sword", colour: "sword" }, "sword", "blade", "cutlass", "katana"),
  ["shield", { thing: "shield", colour: "shield" }], ...spread({ thing: "staff", colour: "staff" }, "staff", "stick"), ["bow", { thing: "bow" }], ["wand", { thing: "wand", colour: "wand" }],
  ...spread({ thing: "backpack", colour: "pack" }, "backpack", "rucksack", "bag"),
  ...spread({ thing: "spikes", colour: "second" }, "spikes", "spike", "spiky", "spiked"),
  ...spread({ thing: "stripes", colour: "second" }, "stripes", "stripe", "striped", "stripy"),
  ...spread({ thing: "spots", colour: "second" }, "spots", "spot", "spotted", "spotty"),
  ["tail", { thing: "tail" }], ...spread({ thing: "eyes", colour: "eyes" }, "eyes", "eye", "eyed"),
  ...spread({ colour: "belly" }, "belly", "tummy"), ["hair", { colour: "hair" }], ["beard", { thing: "beard", colour: "beard" }],
  ...spread({ colour: "main" }, "fur", "scales", "feathers", "body", "coat", "armour", "armor", "dress", "robe", "shirt", "suit"),
  ["skin", { colour: "skin" }], ["shell", { colour: "shell" }], ...spread({ colour: "leaves" }, "leaves", "leaf"), ...spread({ colour: "bark" }, "trunk", "bark"), ...spread({ colour: "shoes" }, "shoes", "boots"), ...spread({ colour: "legs" }, "trousers", "pants"),
  ...spread({ colour: "second" }, "headband", "belt", "sash"),
  ...spread({ thing: "ears" }, "ears", "ear"), ["helmet", { thing: "helmet", colour: "hat" }],
  ["legs", { thing: "legs", colour: "legs" }], ["legged", { thing: "legs" }], ["head", { thing: "head" }],
]);

export const HATS = new Map([["wizard", "wizard"], ["pointy", "wizard"], ["top", "top"], ["straw", "straw"], ["cowboy", "straw"], ["sun", "straw"], ["tricorn", "tricorn"], ["pirate", "tricorn"], ["cap", "cap"], ["baseball", "cap"]]);
export const WINGS = new Map([["bee", "bee"], ["fairy", "bee"], ["insect", "bee"], ["feather", "feather"], ["feathered", "feather"], ["feathery", "feather"], ["angel", "feather"], ["bird", "feather"], ["bat", "skin"], ["dragon", "skin"], ["leather", "skin"]]);

/** What a trade brings when its word stands before an animal: "a knight frog". */
export const ROLES = {
  knight: { sword: true, shield: true, cape: true, hat: "helmet" }, wizard: { hat: "wizard", staff: true }, pirate: { hat: "tricorn", sword: true }, ninja: { sword: true },
  princess: { crown: true, wand: true }, farmer: { hat: "straw" }, astronaut: { backpack: true },
};

/** Words that say how it is. */
export const DESCRIBE = new Map([
  ...spread({ size: 0.7 }, "small", "little"), ...spread({ size: 0.5 }, "tiny", "mini"), ...spread({ size: 1.5 }, "big", "large"), ...spread({ size: 2.4 }, "huge", "giant", "enormous"),
  ...spread({ chub: 1.26 }, "fat", "chubby", "plump", "round"), ...spread({ chub: 0.78 }, "thin", "skinny", "slim"),
  ["tall", { legs: 1.3 }], ["short", { legs: 0.8 }], ["long", {}],
  ["baby", { age: "baby" }], ["young", { age: "young" }], ...spread({ age: "old" }, "old", "ancient"),
  ...spread({ mood: "cute" }, "cute", "adorable", "sweet"), ...spread({ mood: "scary" }, "scary", "evil", "fierce", "spooky"),
  ...spread({ mood: "angry" }, "angry", "mad", "grumpy"), ...spread({ mood: "happy" }, "happy", "cheerful", "smiling"), ...spread({ mood: "sleepy" }, "sleepy", "tired"),
]);

export const PLAIN = new Set(("a an the and or with of in on it its his her their has have having who which wearing wears wear holding holds carrying carries very really some "
  + "please make me my can have give draw i want to be for one two four that is are pair hat dressed spirit").split(" "));
