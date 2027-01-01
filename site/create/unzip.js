// Opens a ZIP: [{ name, bytes }]. For our own packs, in the page and in Node.
export async function unzipped(zip) {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength), out = []; let end = zip.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error("this is no ZIP file");
  let at = v.getUint32(end + 16, true);
  for (let n = v.getUint16(end + 10, true); n > 0; n -= 1) {
    const way = v.getUint16(at + 10, true), packed = v.getUint32(at + 20, true), long = v.getUint16(at + 28, true), from = v.getUint32(at + 42, true), start = from + 30 + v.getUint16(from + 26, true) + v.getUint16(from + 28, true), part = zip.slice(start, start + packed);
    out.push({ name: new TextDecoder().decode(zip.subarray(at + 46, at + 46 + long)), bytes: way ? new Uint8Array(await new Response(new Blob([part]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()) : part });
    at += 46 + long + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return out;
}
