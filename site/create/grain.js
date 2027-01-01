// The looks with a grain (felt, crayon, paint, paper) have the grain as their picture and their colours on the points. Godot 4.7.2 does not switch those on, and
// its light renderer shows them too dark. So a saved file gets one paint for each colour, all with the same grain: every renderer shows that right.
// things/grain.py does the same for the terminal; tests/thing_colours_godot.test.mjs holds the two together.
export const MOST = 48; // paints of one piece; felt, crayon and paper need fewer, the paint brush has more shades and its closest ones are joined

const light = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const dot = (v) => Math.round(255 * Math.min(1, Math.max(0, light(v))));

/** Joins the two closest colours until at most `most` are left. colours: [r, g, b, how many triangles]. Gives { left, own }: own[i] is where colour i went. */
export function joined(colours, most = MOST) {
  const left = colours.map((c) => [...c]), own = colours.map((_, i) => i);
  while (left.length > most) {
    let a = 0, b = 1, least = Infinity;
    for (let i = 0; i < left.length; i += 1) for (let j = i + 1; j < left.length; j += 1) { const d = Math.max(Math.abs(left[i][0] - left[j][0]), Math.abs(left[i][1] - left[j][1]), Math.abs(left[i][2] - left[j][2])); if (d < least) { least = d; a = i; b = j; } }
    const all = left[a][3] + left[b][3]; for (let k = 0; k < 3; k += 1) left[a][k] = (left[a][k] * left[a][3] + left[b][k] * left[b][3]) / all;
    left[a][3] = all; left.splice(b, 1); for (let i = 0; i < own.length; i += 1) own[i] = own[i] === b ? a : own[i] > b ? own[i] - 1 : own[i];
  }
  return { left, own };
}

/** Changes the book of a file. file: what readMoving() gives; add(bytes, more) puts bytes into the binary part and gives their bufferView. */
export function paintsFor(json, file, add) {
  for (const mesh of json.meshes) mesh.primitives = mesh.primitives.flatMap((part) => {
    const paint = json.materials?.[part.material];
    if (part.attributes.COLOR_0 === undefined || part.indices === undefined || (part.mode ?? 4) !== 4 || paint?.pbrMetallicRoughness?.baseColorTexture === undefined) return [part];
    const own = file.read(part.attributes.COLOR_0), wide = json.accessors[part.attributes.COLOR_0].type === "VEC4" ? 4 : 3, at = file.read(part.indices), keys = new Uint32Array(at.length / 3), count = new Map();
    for (let t = 0; t < keys.length; t += 1) {
      const one = [0, 1, 2].map((k) => Math.floor((dot(own[at[t * 3] * wide + k]) + dot(own[at[t * 3 + 1] * wide + k]) + dot(own[at[t * 3 + 2] * wide + k]) + 1) / 3));
      keys[t] = (one[0] << 16) | (one[1] << 8) | one[2]; count.set(keys[t], (count.get(keys[t]) ?? 0) + 1);
    }
    const names = [...count.keys()].sort((a, b) => a - b), where = new Map(names.map((k, i) => [k, i])), { left, own: went } = joined(names.map((k) => [k >> 16, (k >> 8) & 255, k & 255, count.get(k)])), lists = left.map(() => []);
    keys.forEach((k, t) => lists[went[where.get(k)]].push(at[t * 3], at[t * 3 + 1], at[t * 3 + 2]));
    const { COLOR_0, ...attributes } = part.attributes;
    return lists.map((list, n) => {
      const bytes = new Uint8Array(Uint32Array.from(list).buffer), view = add(bytes, { target: 34963 }), had = paint.pbrMetallicRoughness.baseColorFactor ?? [1, 1, 1, 1];
      json.accessors.push({ bufferView: view, componentType: 5125, count: list.length, type: "SCALAR" });
      json.materials.push({ ...paint, name: `${paint.name} ${n + 1}`, pbrMetallicRoughness: { ...paint.pbrMetallicRoughness, baseColorFactor: [0, 1, 2].map((k) => linear(left[n][k] / 255) * had[k]).concat(had[3]) } });
      return { ...part, attributes: { ...attributes }, indices: json.accessors.length - 1, material: json.materials.length - 1 };
    });
  });
}
