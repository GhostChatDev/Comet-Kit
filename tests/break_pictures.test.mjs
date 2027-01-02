// Odd and broken picture files: see-through colours, a turned camera, and files that are cut or damaged.   node --test tests/break_pictures.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { deflateSync } from "node:zlib";
import { readPicture } from "../mcp/read_picture.mjs";

const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length); b.write(type, 4, "latin1"); Buffer.from(data).copy(b, 8); return b; };
function png({ w = 2, h = 1, depth = 8, kind = 2, rows, more = [], short = 0 }) {
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = depth; head[9] = kind;
  const packed = deflateSync(Buffer.from(rows.flat()));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), ...more, chunk("IDAT", packed.subarray(0, packed.length - short)), chunk("IEND", [])]);
}
const exif = (turn) => Buffer.from([73, 73, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, turn, 0, 0, 0, 0, 0, 0, 0]);
/** A JPEG made by Pillow: 64 x 48, with something in it. */
const jpeg = (how = "") => spawnSync("python3", ["-c", `import io,sys\nfrom PIL import Image\ni=Image.radial_gradient("L").resize((64,48)).convert("RGB")\nb=io.BytesIO(); i.save(b,"JPEG"${how}); sys.stdout.buffer.write(b.getvalue())`]).stdout;

test("the one see-through colour of a PNG without an alpha channel is kept", () => {
  const colour = readPicture(png({ rows: [[0, 255, 0, 255, 10, 20, 30]], more: [chunk("tRNS", [0, 255, 0, 0, 0, 255])] }));
  assert.deepEqual([colour.rgba[3], colour.rgba[7]], [0, 255]);
  const grey = readPicture(png({ kind: 0, rows: [[0, 7, 8]], more: [chunk("tRNS", [0, 7])] })); assert.deepEqual([grey.rgba[3], grey.rgba[7]], [0, 255]);
  const deep = readPicture(png({ kind: 0, depth: 16, rows: [[0, 1, 2, 1, 3]], more: [chunk("tRNS", [1, 2])] })); assert.deepEqual([deep.rgba[3], deep.rgba[7]], [0, 255]);
});

test("a PNG that says how the camera was held is turned upright, its fine depth too", () => {
  const got = readPicture(png({ kind: 0, depth: 16, rows: [[0, 10, 0, 200, 0]], more: [chunk("eXIf", exif(6))] }));
  assert.deepEqual([got.width, got.height], [1, 2]); assert.equal(got.rgba[0], 10); assert.equal(got.rgba[4], 200); assert.ok(got.fine[1] > got.fine[0]);
});

test("a cut or damaged picture is refused in plain words", () => {
  assert.throws(() => readPicture(png({ rows: [[9, 1, 2, 3, 4, 5, 6]] })), /damaged/); assert.throws(() => readPicture(png({ depth: 4, rows: [[0, 1, 2, 3]] })), /damaged/);
  assert.throws(() => readPicture(png({ rows: [[0, 1, 2, 3, 4, 5, 6]], short: 6 })), /cut short/);
  for (const how of ["", ",progressive=True"]) {
    const whole = jpeg(how), got = readPicture(whole); assert.deepEqual([got.width, got.height], [64, 48]);
    for (const part of [0.55, 0.75, 0.95]) assert.throws(() => readPicture(whole.subarray(0, Math.floor(whole.length * part))), /cut short|damaged/, `${how} ${part}`);
    const zero = Buffer.from(whole), at = zero.findIndex((b, i) => b === 0xff && (zero[i + 1] === 0xc0 || zero[i + 1] === 0xc2)); zero[at + 11] = 0; assert.throws(() => readPicture(zero), /damaged/);
  }
});
