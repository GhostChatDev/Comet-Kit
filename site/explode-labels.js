// Places for names beside their groups, so that no two names overlap. Pure.

const meet = (a, b, h) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + h && b.y < a.y + h;

/**
 * items [{ text, width, box: { x0, y0, x1, y1 } }] on a W x H picture, lines `h` tall.
 * Returns the items with { x, y }. A name stays on its outer side, a line or two up or down,
 * before it is put on the inner side, where it would lie over another part.
 */
export function placeLabels(items, W, H, h) {
  const placed = [];
  const clamp = (v, max) => Math.min(Math.max(v, 0), Math.max(max, 0));
  const free = (spot) => !placed.some((other) => meet(spot, other, h));
  for (const item of [...items].sort((a, b) => a.box.y0 + a.box.y1 - b.box.y0 - b.box.y1)) {
    const { box, width } = item;
    const left = box.x0 - width - 4, right = box.x1 + 4;
    const sides = (box.x0 + box.x1) / 2 < W / 2 ? [left, right] : [right, left];
    const middle = (box.y0 + box.y1) / 2 - h / 2;
    const lines = [0, 1, -1, 2, -2].map((n) => n * h);
    let spot = null;
    for (const x of sides) {
      spot ||= lines.map((dy) => ({ ...item, x: clamp(x, W - width), y: clamp(middle + dy, H - h) })).find(free);
    }
    // A crowded picture: the first free place anywhere.
    for (let y = 0; !spot && y <= H - h; y += h) {
      for (let x = 0; !spot && x <= W - width; x += 8) spot = free({ x, y, width }) ? { ...item, x, y } : null;
    }
    if (spot) placed.push(spot);
  }
  return placed;
}
