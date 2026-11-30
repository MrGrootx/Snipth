import { describe, expect, test } from "vitest";
import { readImageSize } from "@/main/gallery/image-size";

function pngHeader(width: number, height: number) {
  const bytes = new Uint8Array(32);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

function jpegHeader(width: number, height: number) {
  // SOI, an APP0 segment to skip over, then a baseline start-of-frame.
  const bytes = new Uint8Array([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11,
    0x08, 0, 0, 0, 0, 0x03,
  ]);
  const view = new DataView(bytes.buffer);
  view.setUint16(13, height);
  view.setUint16(15, width);
  return bytes;
}

describe("readImageSize", () => {
  test("reads PNG dimensions from the IHDR chunk", () => {
    expect(readImageSize(pngHeader(1920, 1080))).toEqual({
      height: 1080,
      width: 1920,
    });
  });

  test("walks JPEG segments to the start-of-frame", () => {
    expect(readImageSize(jpegHeader(800, 600))).toEqual({
      height: 600,
      width: 800,
    });
  });

  test("returns null for unknown or truncated data", () => {
    expect(readImageSize(new Uint8Array([1, 2, 3]))).toBeNull();
    expect(readImageSize(pngHeader(10, 10).subarray(0, 20))).toBeNull();
  });
});
