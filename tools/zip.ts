// Reads a ZIP file, as far as the voice notebook and Google Drive make them: stored or deflated, no encryption, below 4 GB.
import { inflateRawSync } from "node:zlib";

/** Every file in it by its path. A file is unpacked when it is asked for. */
export function readZip(zip: Buffer): Map<string, () => Buffer> {
  const files = new Map<string, () => Buffer>(), bad = (why: string) => Error(`this ZIP cannot be read: ${why}`);
  let end = zip.length - 22; while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--;      // the list of contents is at the end
  if (end < 0) throw bad("its end is missing; was it copied completely?");
  let at = zip.readUInt32LE(end + 16);
  for (let n = zip.readUInt16LE(end + 10); n > 0; n--) {
    if (at + 46 > end || zip.readUInt32LE(at) !== 0x02014b50) throw bad("its list of contents is broken");
    const flags = zip.readUInt16LE(at + 8), how = zip.readUInt16LE(at + 10), packed = zip.readUInt32LE(at + 20), size = zip.readUInt32LE(at + 24), name = zip.readUInt16LE(at + 28), start = zip.readUInt32LE(at + 42);
    const path = zip.toString("utf8", at + 46, at + 46 + name); at += 46 + name + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
    if (!path.endsWith("/")) files.set(path, () => {
      if (flags & 1 || how !== 0 && how !== 8) throw bad(`${path} is encrypted or packed in an unknown way`);
      const from = start + 30 + zip.readUInt16LE(start + 26) + zip.readUInt16LE(start + 28), raw = zip.subarray(from, from + packed), out = how ? inflateRawSync(raw) : raw;
      if (out.length !== size) throw bad(`${path} is not complete`); return out;
    });
  }
  return files;
}
