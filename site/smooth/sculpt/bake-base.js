// The block-out's distances, twice: `slow` is right everywhere (for the net), `fast` looks only
// at the parts near the place (for the texels, which ask only close to the surface).
import { makeField, join } from "../field.js";
import { boxSquared } from "../shapes.js";
import { BLOCK, MUSCLES } from "./bake-guard.js";

const CELL = 0.06, NEAR = 0.07;

function near(bits) {
  const cells = new Map();
  return (x, y, z) => {
    const i = Math.floor(x / CELL), j = Math.floor(y / CELL), k = Math.floor(z / CELL);
    const key = ((i + 512) * 1024 + j + 512) * 1024 + k + 512;
    let list = cells.get(key);
    if (!list) {
      const cx = (i + 0.5) * CELL, cy = (j + 0.5) * CELL, cz = (k + 0.5) * CELL;
      list = bits.filter((b) => Math.sqrt(boxSquared(b.box, cx, cy, cz)) < CELL * 0.87 + b.blend + NEAR);
      cells.set(key, list);
    }
    let d = 1e9;
    for (let n = 0; n < list.length; n++) {
      const b = list[n], e = b.distance(x, y, z);
      d = b.cut ? -join(-d, e, b.blend) : join(d, e, b.blend);
    }
    return d < NEAR ? d : NEAR;
  };
}

/** { names, mesh(name) -> { slow, fast, box } } of every mesh of the block-out, without shells. */
export function bases() {
  const plain = Object.fromEntries(Object.entries(BLOCK.meshes).map(([n, m]) => [n, { look: m.look }]));
  const field = makeField({ ...BLOCK, meshes: plain, parts: [...BLOCK.parts, ...MUSCLES.map((p) => ({ ...p, colour: "hide" }))] });
  return new Map(field.names.map((name) => {
    const m = field.mesh(name);
    return [name, { slow: m.distance, fast: near(m.bits), box: m.box, bits: m.bits }];
  }));
}
