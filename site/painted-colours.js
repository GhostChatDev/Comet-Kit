// Colours with a name, for a painted person. Skin and hair have their own: "red hair" is not red paint.
export const HUES = { red: "#c8433a", crimson: "#9e2b3a", orange: "#d9782f", yellow: "#f0c24a", gold: "#dba53a", golden: "#dba53a", green: "#5c8f4e", olive: "#7f8a4a", teal: "#3f8f8c", turquoise: "#4fb0ac", blue: "#3f6fa8", navy: "#343a72", purple: "#7d5ba6", violet: "#7d5ba6", pink: "#d98ba0", brown: "#7a4f33", black: "#2b2438", white: "#f1e8d8", cream: "#f0e2c4", beige: "#d8bd92", grey: "#8b8698", gray: "#8b8698", silver: "#b3b4c6" };
export const SKIN = { pale: "#f4cdb2", light: "#f0c0a0", white: "#f0c0a0", tan: "#d99a6c", brown: "#8a5638", dark: "#6b4029", black: "#553324" };
export const HAIR = { red: "#b5502c", blond: "#e0b45c", blonde: "#e0b45c", yellow: "#e0b45c", brown: "#6b4326", grey: "#b3acbb", gray: "#b3acbb", white: "#e2dce6", silver: "#c9c4d2", black: "#2b2438" };

const mix = (hex, to, k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + parseInt(to.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("")}`;
/** The colour of a named hue (and light or dark) on a part of the recipe; null when no colour was said. */
export function tone(part, hue, shade) {
  if (part === "skin") return SKIN[shade === "dark" && hue === "brown" ? "dark" : hue || shade] || HUES[hue] || null;
  const own = part === "hair" || part === "beard" ? HAIR[hue] : null, c = own || HUES[hue]; if (!c) return null;
  return shade === "dark" ? mix(c, "#1c1236", .35) : shade === "light" || shade === "pale" ? mix(c, "#fff6e4", .4) : c;
}
// What the tap panel offers beside the free colour picker.
export const TRAY = { skin: ["#f4cdb2", "#e8b18a", "#d99a6c", "#a8693f", "#8a5638", "#553324"], hair: ["#2b2438", "#6b4326", "#b5502c", "#e0b45c", "#b3acbb", "#e2dce6"], other: ["#c8433a", "#d9782f", "#f0c24a", "#5c8f4e", "#3f8f8c", "#3f6fa8", "#343a72", "#7d5ba6", "#d98ba0", "#7a4f33", "#2b2438", "#f1e8d8"] };
