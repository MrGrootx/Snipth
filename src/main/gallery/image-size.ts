/** biome-ignore-all lint/suspicious/noBitwiseOperators: image headers pack sizes into bit fields. */
import type { Size } from "@/shared/geometry";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** How many bytes from the start of a file `readImageSize` needs at most. */
export const IMAGE_HEADER_BYTES = 64 * 1024;

/**
 * Reads an image's pixel size from the first bytes of a PNG, JPEG or WebP
 * file, without decoding it. Returns `null` for unknown or truncated data.
 */
export function readImageSize(header: Uint8Array): Size | null {
  const view = new DataView(
    header.buffer,
    header.byteOffset,
    header.byteLength
  );
  return (
    pngSize(header, view) ?? jpegSize(header, view) ?? webpSize(header, view)
  );
}

function pngSize(bytes: Uint8Array, view: DataView): Size | null {
  const isPng = PNG_SIGNATURE.every((byte, index) => bytes[index] === byte);
  if (!isPng || bytes.length < 24) {
    return null;
  }
  // The IHDR chunk always comes first: width and height at offsets 16 and 20.
  return { height: view.getUint32(20), width: view.getUint32(16) };
}

/** Start-of-frame markers carry the size; DHT, JPG and DAC share the range. */
function isStartOfFrame(marker: number) {
  return (
    marker >= 0xc0 &&
    marker <= 0xcf &&
    marker !== 0xc4 &&
    marker !== 0xc8 &&
    marker !== 0xcc
  );
}

function jpegSize(bytes: Uint8Array, view: DataView): Size | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return null;
  }

  // Walk the segment list until a start-of-frame segment appears.
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      return null;
    }
    const marker = bytes[offset + 1];
    if (isStartOfFrame(marker)) {
      return {
        height: view.getUint16(offset + 5),
        width: view.getUint16(offset + 7),
      };
    }
    offset += 2 + view.getUint16(offset + 2);
  }
  return null;
}

function webpSize(bytes: Uint8Array, view: DataView): Size | null {
  const ascii = (start: number, length: number) =>
    String.fromCharCode(...bytes.subarray(start, start + length));
  if (bytes.length < 30 || ascii(0, 4) !== "RIFF" || ascii(8, 4) !== "WEBP") {
    return null;
  }

  switch (ascii(12, 4)) {
    case "VP8 ":
      return {
        height: view.getUint16(28, true) & 0x3f_ff,
        width: view.getUint16(26, true) & 0x3f_ff,
      };
    case "VP8L": {
      const bits = view.getUint32(21, true);
      return {
        height: ((bits >> 14) & 0x3f_ff) + 1,
        width: (bits & 0x3f_ff) + 1,
      };
    }
    case "VP8X":
      return {
        height: 1 + (view.getUint32(27, true) & 0xff_ff_ff),
        width: 1 + (view.getUint32(24, true) & 0xff_ff_ff),
      };
    default:
      return null;
  }
}
