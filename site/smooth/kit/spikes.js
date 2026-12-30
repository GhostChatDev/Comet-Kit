// Horns and rows of spikes, each rooted on the surface it is given.
import { plus, unit } from "./builder.js";

/** A pair of horns on top of the head, curving back. `spread` moves them apart for a hat. */
export function horns(b, f, { x = 0.24, size = 1, colour = "horn", on } = {}) {
  b.mesh("horns", { swept: true });
  const from = [x * f.k, b.top(x * f.k, f(0, 0, 0.02)[2], f(0, 2.25, 0)[1], on) - 0.06, f(0, 0, 0.02)[2]];
  const at = (dx, dy, dz) => plus(from, [dx * f.k * size, dy * f.k * size, dz * f.k * size]);
  b.curve("horn", [from, at(0.05, 0.22, -0.03), at(0.09, 0.36, -0.14), at(0.12, 0.42, -0.3)],
    f.len([0.11 * size, 0.082 * size, 0.052 * size, 0.015]), colour, { mesh: "horns", mirror: true, bone: "head" });
}

/**
 * Spikes on the middle line. Each of `spots` is { middle, dir, size, bone }: from the middle the
 * way dir, the surface is found and the spike stands on it, leaning the way `lean`.
 */
export function spikes(b, spots, colour = "accent") {
  b.mesh("spikes", { swept: true });
  for (const { middle, dir, size = 1, bone, mesh, lean = [0, 0.25, -0.65] } of spots) {
    const way = unit(dir), base = plus(b.out(middle, way, mesh), way, -0.04 * size);
    const tip = unit(plus(way, lean));
    b.curve("spike", [base, plus(base, way, 0.16 * size), plus(plus(base, way, 0.17 * size), tip, 0.13 * size)],
      [0.105 * size, 0.064 * size, 0.012], colour, { mesh: "spikes", flat: 0.7, bone });
  }
}
