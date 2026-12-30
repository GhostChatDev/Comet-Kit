// A cap: a shell over a ball, from its top down to `open` degrees above the middle (a shoulder
// cap, a swept part named `lid`). The rim has its own colour (`inner`). Eye lids are in lid.js.
import { turnedBy } from "./shapes.js";

const { cos, sin, PI } = Math;
const AROUND = 18, UP = 3;

export function cap({ at, size, thick, open, turn, inner }) {
  const place = turnedBy(turn);
  const positions = [], indices = [], rimmed = [];
  const put = (grow, height, round, isRim) => {
    const p = [
      (size[0] + grow) * cos(height) * sin(round), (size[1] + grow) * sin(height), (size[2] + grow) * cos(height) * cos(round),
    ];
    positions.push(...place(p).map((v, i) => v + at[i]));
    rimmed.push(isRim);
  };
  // The lid hangs lowest in front and sits higher toward the sides and back.
  const edge = (round) => ((open + 18 * (1 - cos(round))) * PI) / 180;
  const shell = (grow) => {
    const first = positions.length / 3;
    for (let j = 0; j < UP; j += 1) {
      for (let i = 0; i < AROUND; i += 1) {
        const round = (i / AROUND) * 2 * PI, low = edge(round);
        put(grow, low + (PI / 2 - low) * (j / UP), round, j === 0);
      }
    }
    put(grow, PI / 2, 0, false);
    return first;
  };
  const outer = shell(thick), under = shell(0.002);
  const bead = positions.length / 3;
  for (let i = 0; i < AROUND; i += 1) {
    const round = (i / AROUND) * 2 * PI;
    put(thick * 0.6, edge(round) - 0.07, round, true);
  }
  for (const [first, out] of [[outer, true], [under, false]]) {
    for (let j = 0; j < UP; j += 1) {
      for (let i = 0; i < AROUND; i += 1) {
        const a = first + j * AROUND + i, b = first + j * AROUND + ((i + 1) % AROUND);
        const c = j === UP - 1 ? first + UP * AROUND : a + AROUND, d = j === UP - 1 ? c : b + AROUND;
        const tris = j === UP - 1 ? [[a, b, c]] : [[a, b, d], [a, d, c]];
        for (const [x, y, z] of tris) indices.push(...(out ? [x, y, z] : [x, z, y]));
      }
    }
  }
  for (let i = 0; i < AROUND; i += 1) {
    const j = (i + 1) % AROUND;
    indices.push(outer + j, outer + i, bead + i, outer + j, bead + i, bead + j);
    indices.push(bead + j, bead + i, under + i, bead + j, under + i, under + j);
  }
  return { positions, indices, inner: inner ? rimmed : null };
}
