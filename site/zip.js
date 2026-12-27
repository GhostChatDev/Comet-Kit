// A ZIP file of [{ name, bytes }], stored without packing (PNG and WAV hardly shrink).
// The date is fixed, so the same things give the same ZIP.
import { crc32 } from "./png.js";

const DATE = ((2026 - 1980) << 9) | (1 << 5) | 1; // 1 January 2026

export function zipBytes(entries) {
  const files = [], index = [];
  let at = 0;
  for (const { name, bytes } of entries) {
    const label = new TextEncoder().encode(name);
    const crc = crc32(bytes);
    const local = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x800, 2], [12, DATE, 2], [14, crc, 4], [18, bytes.length, 4], [22, bytes.length, 4], [26, label.length, 2]]
      .forEach(([o, v, n]) => (n === 4 ? local.setUint32(o, v, true) : local.setUint16(o, v, true)));
    const central = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x800, 2], [14, DATE, 2], [16, crc, 4], [20, bytes.length, 4], [24, bytes.length, 4], [28, label.length, 2], [42, at, 4]]
      .forEach(([o, v, n]) => (n === 4 ? central.setUint32(o, v, true) : central.setUint16(o, v, true)));
    files.push(new Uint8Array(local.buffer), label, bytes);
    index.push(new Uint8Array(central.buffer), label);
    at += 30 + label.length + bytes.length;
  }
  const size = index.reduce((s, p) => s + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);
  const all = [...files, ...index, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  all.reduce((o, p) => { out.set(p, o); return o + p.length; }, 0);
  return out;
}
