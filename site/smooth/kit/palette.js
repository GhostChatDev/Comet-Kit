// Colours that go together. One main colour is enough: belly, second colour, dark and eyes follow.
const { round, min, max, abs } = Math;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const hex = (c) => `#${c.map((v) => round(max(0, min(255, v))).toString(16).padStart(2, "0")).join("")}`;
export const mix = (a, b, share) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * share));
export const light = (c) => { const [r, g, b] = rgb(c); return (0.3 * r + 0.55 * g + 0.15 * b) / 255; };

function hsl(c) {
  const [r, g, b] = rgb(c).map((v) => v / 255), top = max(r, g, b), low = min(r, g, b), d = top - low, l = (top + low) / 2;
  const h = !d ? 0 : top === r ? ((g - b) / d + 6) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d ? d / (1 - abs(2 * l - 1)) : 0, l];
}
function fromHsl([h, s, l]) {
  const a = s * min(l, 1 - l);
  const f = (n) => { const k = (n + h / 30) % 12; return 255 * (l - a * max(-1, min(k - 3, 9 - k, 1))); };
  return hex([f(0), f(8), f(4)]);
}
/** The same colour with its hue turned, and made more or less strong and light. */
export function shift(c, turn = 0, strong = 0, bright = 0) {
  const [h, s, l] = hsl(c);
  return fromHsl([(h + turn + 360) % 360, max(0, min(1, s + strong)), max(0.04, min(0.97, l + bright))]);
}

/** The colour that stands out beside this one and still goes with it. */
export function partner(main) {
  const [h, s, l] = hsl(main);
  if (s < 0.2) return l > 0.5 ? "#e8604c" : "#f2b43a";
  if (h > 140 && h < 265) return "#f79343";
  if (h >= 265 && h < 330) return "#f4c542";
  if (h >= 70 && h <= 140) return "#f2b43a";
  if (h >= 15 && h < 70) return "#2f7fd6";
  return "#f4c542";
}

/** The soft under side. A pale coat gets a warm one, not a white one. */
export const belly = (main) => (light(main) > 0.75 ? mix(main, "#e8b88c", 0.28) : mix(main, "#fff1cf", 0.82));
export const deep = (main, share = 0.28) => mix(shift(main, 0, 0.05, 0), "#1a1030", share);

/** An iris that is seen against this coat. */
export function irisFor(main, kind) {
  const [h, s] = hsl(main);
  if (s > 0.2 && h < 50) return kind === "fox" ? "#3f8f4a" : "#4d9a34";
  if (s > 0.2 && h > 140 && h < 265) return "#d46a12";
  if (s > 0.2 && h >= 70) return "#b8691a";
  return light(main) < 0.3 ? "#e8a81e" : "#2f78d0";
}

/** The same numbers for the same seed, always. */
export function seeded(seed) {
  let s = (Math.imul(seed | 0, 2654435761) ^ 0x5bd1e995) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
