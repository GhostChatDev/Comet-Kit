// Each person's hair, by name: style, colours (dark, mid, light in sRGB) and the parting.
export const HAIR = {
  Tamsin: { style: "tail", colours: [[62, 33, 19], [104, 62, 39], [172, 124, 90]], brows: [96, 58, 38], lashes: true },
  Bram: { style: "crop", colours: [[28, 18, 12], [68, 47, 34], [126, 102, 84]], brows: [66, 44, 31], stubble: 0.75 },
  Ines: { style: "bun", colours: [[9, 8, 9], [25, 22, 24], [96, 89, 92]], brows: [40, 27, 23], lashes: true },
  Ozren: { style: "swept", colours: [[132, 126, 117], [174, 168, 159], [214, 209, 202]], brows: [176, 170, 165], beard: true, part: -1 },
  Noor: { style: "bob", colours: [[98, 38, 16], [156, 74, 34], [220, 136, 82]], brows: [146, 80, 48], lashes: true },
  Kofi: { style: "coils", colours: [[8, 7, 6], [29, 24, 20], [74, 65, 58]], brows: [24, 18, 16], stubble: 0.3 },
};

// Anyone else wears what their `look` asks for.
export function hairOf(person = {}) {
  const known = HAIR[person.name], look = person.look || {};
  if (known) return { name: person.name, part: 1, ...known };
  const base = look.hairColour || [104, 66, 44];
  const style = { tail: "tail", swept: person.body?.sex === "m" ? "swept" : "tail", bun: "bun", bob: "bob", crop: "crop", coils: "coils", curls: "curls", afro: "curls" }[look.hair] || "tail";
  return { name: person.name || "", part: look.part || 1, style, colours: [base.map((v) => v * 0.7), base, base.map((v) => Math.min(255, v * 1.5 + 30))], brows: look.brows || base, beard: !!look.beard, stubble: look.stubble || 0, curl: look.hair, bold: !!look.bold, lashes: !!look.lashes };
}
