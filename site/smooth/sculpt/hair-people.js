// Each person's hair, by name: style, colours (dark, mid, light in sRGB) and the parting.
export const HAIR = {
  Tamsin: { style: "tail", colours: [[76, 40, 23], [106, 62, 40], [160, 116, 86]], brows: [96, 58, 38], lashes: true },
  Bram: { style: "crop", colours: [[58, 40, 27], [84, 60, 44], [132, 108, 90]], brows: [66, 44, 31], stubble: 0.75 },
  Ines: { style: "bun", colours: [[17, 15, 16], [33, 29, 31], [92, 84, 86]], brows: [40, 27, 23], lashes: true },
  Ozren: { style: "swept", colours: [[122, 114, 108], [164, 157, 152], [200, 196, 193]], brows: [176, 170, 165], beard: true, part: -1 },
  Noor: { style: "bob", colours: [[106, 40, 18], [156, 70, 36], [204, 118, 74]], brows: [146, 80, 48], lashes: true },
  Kofi: { style: "coils", colours: [[18, 15, 13], [34, 29, 26], [76, 68, 63]], brows: [24, 18, 16], stubble: 0.3 },
};

// Anyone else wears what their `look` asks for.
export function hairOf(person = {}) {
  const known = HAIR[person.name], look = person.look || {};
  if (known) return { name: person.name, part: 1, ...known };
  const base = look.hairColour || [104, 66, 44];
  const style = { swept: "tail", bun: "bun", bob: "bob", crop: "crop" }[look.hair] || "tail";
  return { name: person.name || "", part: look.part || 1, style, colours: [base.map((v) => v * 0.7), base, base.map((v) => Math.min(255, v * 1.5 + 30))], brows: look.brows || base, beard: !!look.beard, stubble: look.stubble || 0 };
}
