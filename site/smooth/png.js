// An own small PNG packer: 8 bit RGB, a filter chosen for each row, packed with zlib in Node
// and with CompressionStream in a browser or worker.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function chunk(type, data) {
  const out = new Uint8Array(data.length + 12), view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) c = TABLE[(c ^ out[i]) & 255] ^ (c >>> 8);
  view.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0);
  return out;
}

// Each row gets the filter whose result is nearest to zero: none, left, up or Paeth.
function filtered(rgb, width, height) {
  const row = width * 3, out = new Uint8Array((row + 1) * height);
  const tries = [new Uint8Array(row), new Uint8Array(row), new Uint8Array(row), new Uint8Array(row)];
  const kinds = [0, 1, 2, 4];
  for (let y = 0; y < height; y++) {
    const at = y * row, cost = [0, 0, 0, 0];
    for (let x = 0; x < row; x++) {
      const v = rgb[at + x], a = x >= 3 ? rgb[at + x - 3] : 0, b = y ? rgb[at - row + x] : 0, c = y && x >= 3 ? rgb[at - row + x - 3] : 0;
      const pa = b > c ? b - c : c - b, pb = a > c ? a - c : c - a, pc = Math.abs(a + b - 2 * c);
      const made = [v, v - a, v - b, v - (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)];
      for (let f = 0; f < 4; f++) {
        const u = made[f] & 255;
        tries[f][x] = u;
        cost[f] += u < 128 ? u : 256 - u;
      }
    }
    let best = 0;
    for (let f = 1; f < 4; f++) if (cost[f] < cost[best]) best = f;
    out[y * (row + 1)] = kinds[best];
    out.set(tries[best], y * (row + 1) + 1);
  }
  return out;
}

async function deflate(bytes, stream) {
  if (!stream && globalThis.process?.versions?.node) {
    const zlib = await import('node:zlib');
    return new Uint8Array(zlib.deflateSync(bytes, { level: 8 }));
  }
  const packed = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(packed).arrayBuffer());
}

// rgb: width * height * 3 bytes. Resolves to the file. `stream` forces the browser way.
export async function png(rgb, width, height, { stream = false } = {}) {
  const head = new Uint8Array(13), view = new DataView(head.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  head.set([8, 2, 0, 0, 0], 8);
  const parts = [
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', head),
    chunk('IDAT', await deflate(filtered(rgb, width, height), stream)), chunk('IEND', new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  parts.reduce((at, p) => { out.set(p, at); return at + p.length; }, 0);
  return out;
}
