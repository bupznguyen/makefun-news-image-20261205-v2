// The World in One Picture — 5 December 2026.
// Copies the front-page image shipped in this repository to the output
// directory and checks it meets the competition's image gate:
// JPEG magic bytes, at most 1 MiB, exactly 1024 by 1024 pixels.
import { copyFileSync, mkdirSync, readFileSync, statSync, chmodSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";
const target = join(outDir, "entry.png");
const source = join(dirname(fileURLToPath(import.meta.url)), "entry.png");

mkdirSync(outDir, { recursive: true });
copyFileSync(source, target);
chmodSync(target, 0o644);

// The copy must be byte-identical to the shipped image, so two runs of
// this program always write the same bytes.
const written = readFileSync(target);
const original = readFileSync(source);
if (!written.equals(original)) throw new Error("copy differs from entry.png");

const size = statSync(target).size;
if (size > 1048576) throw new Error(`entry.png is ${size} bytes, over the 1 MiB cap`);
if (written[0] !== 0xff || written[1] !== 0xd8 || written[2] !== 0xff) {
  throw new Error("entry.png is not a JPEG (bad magic bytes)");
}

// Read the image dimensions from the JPEG start-of-frame segment.
function jpegSize(buf: Buffer): [number, number] {
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) throw new Error("broken JPEG marker stream");
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    }
    i += 2 + len;
  }
  throw new Error("no JPEG start-of-frame segment found");
}

const [width, height] = jpegSize(written);
if (width !== 1024 || height !== 1024) {
  throw new Error(`entry.png is ${width}x${height}, expected 1024x1024`);
}

console.log(`wrote ${target} (${size} bytes, ${width}x${height})`);
