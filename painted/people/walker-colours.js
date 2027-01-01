// The lamp walker's colours: base, a dark that goes to blue violet or wine (never grey), a warmer light.
export const C = {
  hair: ["#c4562a", "#591a40", "#ffb264"], skin: ["#f0ba90", "#a85f80", "#ffe8c6"], cape: ["#23656e", "#1b2152", "#62bda6"],
  lining: ["#d48c3a", "#74294e", "#ffd07a"], blouse: ["#eddcb8", "#8c78aa", "#fffae4"], vest: ["#8a3558", "#351444", "#e0708a"],
  trousers: ["#4a4c86", "#211c50", "#8b8ccc"], boots: ["#8e5230", "#40193c", "#dc9a5a"], leather: ["#6e3a2c", "#32143a", "#bf7a4c"],
  gold: ["#e6a838", "#8a3048", "#fff09a"], wood: ["#9a6238", "#4a2140", "#e2ac6c"], feather: ["#f4ead8", "#9a88bc", "#ffffff"],
};
export const INK = "#170c30";
// The cool edge lies on the side away from the light.
export const P = (k, o = {}) => ({ base: C[k][0], dark: C[k][1], light: C[k][2], rim: "#8fb8ff", rimAt: [3, -2], inkc: INK, ...o });
// the lantern's warm light on what stands near it; use it inside `more`
export function lampLight(c, x, y, r, a = .5) {
  const g = c.createRadialGradient(x, y, 10, x, y, r); g.addColorStop(0, `rgba(255,196,92,${a})`); g.addColorStop(1, "rgba(255,170,80,0)");
  c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
