// Paint that follows the body it is on: a soft belly, plates, stripes and spots.
const { sin, cos } = Math;

/** A line on the surface: from the middle out, the ways named. */
const line = (b, middle, ways, mesh) => ways.map((d) => b.out(middle, d, mesh));

/** A soft belly on the front of the torso. */
export function softBelly(b, { at, size }) {
  const [x, y] = at;
  b.dot("belly", [x, y, b.front(x, y, 0.4) - size[2] * 0.25], size, { soft: 0.01 });
}

/** Belly plates: the pale front with creases across it. */
export function plates(b, { at, size }) {
  const [, y] = at, [w, h] = size, z = b.front(0, y, 0.42);
  b.dot("belly", [0, y + h * 0.15, z - 0.02], [w * 0.95, h * 1.15, size[2]], { soft: 0.006 });
  for (let i = 0; i < 5; i += 1) {
    const row = y - h * 0.62 + i * h * 0.34, wide = w * (i === 4 ? 0.6 : 0.75);
    const points = [-1, -0.5, 0, 0.5, 1].map((u) => {
      const x = u * wide, py = row + 0.035 * u * u;
      return [x, py, b.front(x, py, z) - 0.004];
    });
    b.stroke("plate", points, [0.004, 0.011, 0.012, 0.011, 0.004], { soft: 0.004, dent: 0.016 });
  }
}

/** Stripes on the brow, the sides and back of the head, and over the back. */
export function stripes(b, head, torso, mesh = "body") {
  const { at, r } = head, paint = (points, wide) => b.stroke("stripe", points, [0.008, wide, 0.008], { soft: 0.006, mesh });
  const way = (a, up) => [sin(a) * cos(up), sin(up), cos(a) * cos(up)];
  for (const a of [-0.3, 0, 0.3]) paint(line(b, at, [way(a * 0.8, 1.02), way(a, 0.82), way(a * 0.9, 0.62)], mesh), 0.045 * r);
  for (const side of [1, -1]) for (const up of [0.12, -0.18]) paint(line(b, at, [way(side * 2.0, up + 0.08), way(side * 1.55, up), way(side * 1.1, up)], mesh), 0.085 * r);
  for (const up of [0.5, 0.15, -0.2]) paint(line(b, at, [way(Math.PI - 0.8, up), way(Math.PI, up + 0.12), way(Math.PI + 0.8, up)], mesh), 0.085 * r);
  for (const up of [0.35, -0.1]) paint(line(b, torso.at, [way(Math.PI - 1.2, up), way(Math.PI, up + 0.15), way(Math.PI + 1.2, up)], mesh), 0.1 * torso.r);
}

/** Round spots over the back of the head and body, the same for the same seed. */
export function spots(b, head, torso, rand, colour = "stripe", mesh = "body") {
  for (const [middle, size, many] of [[head.at, head.r, 11], [torso.at, torso.r, 9]]) {
    for (let i = 0; i < many; i += 1) {
      const a = Math.PI + (((i * 0.618 + rand() * 0.2) % 1) - 0.5) * 4.6, up = -0.35 + ((i * 0.381 + rand() * 0.2) % 1) * 1.35;
      // Not on the face.
      if (cos(a) > 0.2 && up < 0.65) continue;
      const p = b.out(middle, [sin(a) * cos(up), sin(up), cos(a) * cos(up)], mesh);
      b.dot(colour, p, size * (0.12 + rand() * 0.09), { soft: 0.012, mesh });
    }
  }
}
