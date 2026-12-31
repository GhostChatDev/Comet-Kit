// Flat test drawings, made here: a frog with a backpack and a tail, and a lantern.
export function paper(width, height) {
  const rgba = new Uint8Array(width * height * 4).fill(255);
  const fill = (inside, colour) => { for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) if (inside(x, y)) rgba.set(colour, (y * width + x) * 4); };
  return {
    width, height, rgba,
    oval: (cx, cy, rx, ry, c) => fill((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, [...c, 255]),
    box: (x0, y0, x1, y1, c) => fill((x, y) => x >= x0 && x < x1 && y >= y0 && y < y1, [...c, 255]),
  };
}
const GREEN = [70, 160, 60], BELLY = [200, 220, 140], DARK = [20, 30, 20], PACK = [180, 60, 40], EYE = [245, 245, 220];

/** `side` is the left side: the frog looks to the left, so its back, pack and tail are on the right. */
function frog(p, x, view, extras = true) {
  if (view === "side") p.oval(x - 12, 285, 48, 14, GREEN); else for (const s of [-1, 1]) p.oval(x + s * 45, 285, 32, 14, GREEN);
  p.oval(x, 200, view === "side" ? 55 : 70, 85, GREEN);
  p.oval(x, 100, view === "side" ? 52 : 68, 52, GREEN);
  if (view === "front") {
    p.oval(x, 215, 40, 58, BELLY);
    for (const s of [-1, 1]) { p.oval(x + s * 38, 55, 22, 22, GREEN); p.oval(x + s * 38, 55, 13, 13, EYE); p.oval(x + s * 38, 55, 7, 7, DARK); }
    p.box(x - 30, 115, x + 30, 121, DARK);
  }
  if (view === "back") { for (const s of [-1, 1]) p.oval(x + s * 38, 55, 22, 22, GREEN); if (extras) p.box(x - 48, 150, x + 48, 248, PACK); }
  if (view === "side") {
    p.oval(x - 20, 55, 22, 22, GREEN); p.oval(x - 26, 55, 10, 11, EYE); p.oval(x - 30, 55, 5, 6, DARK);
    if (extras) { p.box(x + 40, 150, x + 108, 248, PACK); p.box(x + 15, 262, x + 112, 278, GREEN); }
  }
}
export function frogViews(extras = true) {
  const wide = paper(760, 320);
  ["front", "side", "back"].forEach((view, i) => frog(wide, [130, 370, 630][i], view, extras));
  return wide;
}
export function frogOne(view) { const p = paper(300, 320); frog(p, 140, view); return p; }

export function lantern() {
  const p = paper(240, 340), IRON = [60, 56, 52], GLASS = [235, 180, 70];
  p.oval(120, 50, 34, 34, IRON); p.oval(120, 50, 22, 22, [255, 255, 255]);
  p.box(75, 76, 165, 100, IRON); p.box(95, 66, 145, 78, IRON);
  p.oval(120, 185, 72, 92, GLASS); p.box(116, 96, 124, 276, IRON);
  p.box(68, 268, 172, 292, IRON); p.box(55, 292, 185, 312, IRON);
  return p;
}
