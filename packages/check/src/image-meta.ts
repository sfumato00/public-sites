import { readFile } from "node:fs/promises";
import path from "node:path";
import { inflateSync } from "node:zlib";

export class ImageMetaError extends Error {}

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_PIXELS = new Set([
  "IHDR",
  "PLTE",
  "IDAT",
  "IEND",
  "tRNS",
  "gAMA",
  "cHRM",
  "sRGB",
  "pHYs",
  "sBIT",
  "bKGD",
  "hIST",
]);
const WEBP_PIXELS = new Set(["VP8 ", "VP8L", "VP8X", "ALPH", "ANIM", "ANMF"]);

function decodeText(buf: Buffer): string {
  return buf.toString("utf8");
}

function splitNull(buf: Buffer): [Buffer, Buffer] {
  const idx = buf.indexOf(0);
  if (idx < 0) return [buf, Buffer.alloc(0)];
  return [buf.subarray(0, idx), buf.subarray(idx + 1)];
}

export function extractPngMetadata(buf: Buffer): string[] {
  if (buf.length < 8 || !buf.subarray(0, 8).equals(PNG_SIG)) {
    throw new ImageMetaError("not a PNG");
  }
  const out: string[] = [];
  let i = 8;
  while (i + 8 <= buf.length) {
    const len = buf.readUInt32BE(i);
    const kind = buf.subarray(i + 4, i + 8).toString("latin1");
    const end = i + 8 + len;
    if (end + 4 > buf.length) {
      throw new ImageMetaError("truncated PNG chunk");
    }
    const data = buf.subarray(i + 8, end);
    i = end + 4;
    if (PNG_PIXELS.has(kind)) continue;
    const [key, rawRest] = splitNull(data);
    let rest = rawRest;
    try {
      if (kind === "zTXt" || kind === "iCCP") {
        rest = inflateSync(rest.subarray(1));
      } else if (kind === "iTXt" && rest.length >= 2 && rest[0] === 1) {
        const afterFlags = rest.subarray(2);
        const [lang, afterLang] = splitNull(afterFlags);
        const [tkey, compressed] = splitNull(afterLang);
        rest = Buffer.concat([lang, Buffer.from(" "), tkey, Buffer.from(" "), inflateSync(compressed)]);
      }
    } catch {
      throw new ImageMetaError("bad compressed PNG chunk");
    }
    out.push(`${kind} ${decodeText(key)} ${decodeText(rest)}`);
  }
  return out;
}

export function extractWebpMetadata(buf: Buffer): string[] {
  if (
    buf.length < 12 ||
    buf.subarray(0, 4).toString("latin1") !== "RIFF" ||
    buf.subarray(8, 12).toString("latin1") !== "WEBP"
  ) {
    throw new ImageMetaError("not a WebP");
  }
  const out: string[] = [];
  let i = 12;
  while (i + 8 <= buf.length) {
    const kind = buf.subarray(i, i + 4).toString("latin1");
    const len = buf.readUInt32LE(i + 4);
    const end = i + 8 + len;
    if (end > buf.length) {
      throw new ImageMetaError("truncated WebP chunk");
    }
    if (!WEBP_PIXELS.has(kind)) {
      out.push(`${kind} ${decodeText(buf.subarray(i + 8, end))}`);
    }
    i = end + (len & 1);
  }
  return out;
}

export function extractJpegMetadata(buf: Buffer): string[] {
  if (buf.length < 2 || buf[0] !== 0xff || buf[1] !== 0xd8) {
    throw new ImageMetaError("not a JPEG");
  }
  const out: string[] = [];
  let i = 2;
  while (i + 4 <= buf.length && buf[i] === 0xff) {
    const marker = buf[i + 1]!;
    if (marker === 0xda) break;
    const len = buf.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buf.length) {
      throw new ImageMetaError("truncated JPEG segment");
    }
    if ((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe) {
      out.push(decodeText(buf.subarray(i + 4, i + 2 + len)));
    }
    i += 2 + len;
  }
  return out;
}

export function extractIcoMetadata(buf: Buffer): string[] {
  if (buf.length < 6 || buf[0] !== 0 || buf[1] !== 0 || buf[2] !== 1 || buf[3] !== 0) {
    throw new ImageMetaError("not an ICO");
  }
  const count = buf.readUInt16LE(4);
  const out: string[] = [];
  for (let k = 0; k < count; k += 1) {
    const base = 6 + 16 * k;
    if (base + 16 > buf.length) throw new ImageMetaError("truncated ICO directory");
    const size = buf.readUInt32LE(base + 8);
    const off = buf.readUInt32LE(base + 12);
    if (off + size > buf.length) throw new ImageMetaError("truncated ICO image");
    const img = buf.subarray(off, off + size);
    if (img.length >= 8 && img.subarray(0, 8).equals(PNG_SIG)) {
      out.push(...extractPngMetadata(img));
    }
  }
  return out;
}

export async function extractImageMetadata(filePath: string): Promise<string[]> {
  const buf = await readFile(filePath);
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png") return extractPngMetadata(buf);
  if (ext === ".webp") return extractWebpMetadata(buf);
  if (ext === ".ico") return extractIcoMetadata(buf);
  if (ext === ".jpg" || ext === ".jpeg") return extractJpegMetadata(buf);
  throw new ImageMetaError(`unsupported image type: ${ext}`);
}
