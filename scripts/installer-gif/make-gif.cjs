"use strict";
// Renders the installer's loading animation (assets/installing.gif): the app
// icon slides in with the app's name from app.config.json, then "Installing…"
// and a moving progress bar, looping seamlessly, on a transparent background.
// Re-run after renaming the app or changing its icon:
//
//   pnpm installer-gif
//
// It's an Electron script: frames are rendered from splash.html off screen
// and encoded with the small GIF encoder below (no extra packages).
const fs = require("node:fs");
const path = require("node:path");
const { app, BrowserWindow } = require("electron");

const root = path.resolve(__dirname, "..", "..");
const appConfig = JSON.parse(
  fs.readFileSync(path.join(root, "app.config.json"), "utf8")
);
const iconPath = path.join(root, "src", "assets", "app-icon.png");
const outPath = path.join(root, "assets", "installing.gif");

const WIDTH = 380;
const HEIGHT = 250;
const FPS = 25;
const LOOP_SECONDS = 3.0;
const FRAMES = Math.round(FPS * LOOP_SECONDS);
/**
 * GIF transparency is all-or-nothing per pixel: pixels at least this opaque
 * are kept, fainter ones become transparent.
 */
const ALPHA_CUTOFF = 128;
/** Semi-transparent edges are blended onto this dark tone (BGR). */
const MATTE = [31, 28, 28];
/** Palette index reserved for "transparent". */
const TRANSPARENT = 0;

/**
 * Turns a premultiplied BGRA frame into opaque pixels plus a transparency
 * mask (stored in the alpha byte: 0 transparent, 255 opaque).
 */
function flattenAlpha(bgra) {
  for (let i = 0; i < bgra.length; i += 4) {
    const alpha = bgra[i + 3];
    if (alpha < ALPHA_CUTOFF) {
      bgra[i + 3] = 0;
      continue;
    }
    const rest = 1 - alpha / 255;
    for (let c = 0; c < 3; c++) {
      bgra[i + c] = Math.min(255, Math.round(bgra[i + c] + MATTE[c] * rest));
    }
    bgra[i + 3] = 255;
  }
  return bgra;
}

// ---- palette (popularity over 5-bit buckets) ----
function buildPalette(frames) {
  const count = new Uint32Array(32_768);
  const sum = new Float64Array(32_768 * 3);
  for (const bgra of frames) {
    for (let i = 0; i < bgra.length; i += 4) {
      if (bgra[i + 3] === 0) {
        continue;
      }
      const r = bgra[i + 2],
        g = bgra[i + 1],
        b = bgra[i];
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      count[key]++;
      sum[key * 3] += r;
      sum[key * 3 + 1] += g;
      sum[key * 3 + 2] += b;
    }
  }
  const used = [];
  for (let k = 0; k < 32_768; k++) {
    if (count[k]) {
      used.push(k);
    }
  }
  used.sort((a, b) => count[b] - count[a]);
  // Index 0 is the transparent colour; the rest are the most used colours.
  const palette = [
    [0, 0, 0],
    ...used
      .slice(0, 255)
      .map((k) => [
        Math.round(sum[k * 3] / count[k]),
        Math.round(sum[k * 3 + 1] / count[k]),
        Math.round(sum[k * 3 + 2] / count[k]),
      ]),
  ];
  while (palette.length < 256) {
    palette.push([0, 0, 0]);
  }
  const lookup = new Int16Array(32_768).fill(-1);
  const nearest = (key) => {
    if (lookup[key] >= 0) {
      return lookup[key];
    }
    const r = ((key >> 10) & 31) * 8 + 4,
      g = ((key >> 5) & 31) * 8 + 4,
      b = (key & 31) * 8 + 4;
    let best = 1,
      bestD = Number.POSITIVE_INFINITY;
    for (let p = 1; p < palette.length; p++) {
      const [pr, pg, pb] = palette[p];
      const d = (pr - r) ** 2 * 3 + (pg - g) ** 2 * 4 + (pb - b) ** 2 * 2;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    lookup[key] = best;
    return best;
  };
  return { nearest, palette };
}

// ---- LZW (GIF variant), following the classic omggif encoder ----
function lzw(indices, minCodeSize) {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let table = new Map();
  const out = [];
  let cur = 0;
  let bits = 0;
  const emit = (code) => {
    cur |= code << bits;
    bits += codeSize;
    while (bits >= 8) {
      out.push(cur & 255);
      cur >>>= 8;
      bits -= 8;
    }
  };
  emit(clearCode);
  let [prefix] = indices;
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const found = table.get(key);
    if (found !== undefined) {
      prefix = found;
      continue;
    }
    emit(prefix);
    if (nextCode === 4096) {
      emit(clearCode);
      nextCode = eoiCode + 1;
      codeSize = minCodeSize + 1;
      table = new Map();
    } else {
      if (nextCode >= 1 << codeSize) {
        codeSize++;
      }
      table.set(key, nextCode++);
    }
    prefix = k;
  }
  emit(prefix);
  emit(eoiCode);
  if (bits > 0) {
    out.push(cur & 255);
  }
  return out;
}

function writeGif(frames, delayCs) {
  const { palette, nearest } = buildPalette(frames);
  const bytes = [];
  const u16 = (v) => bytes.push(v & 255, (v >> 8) & 255);
  bytes.push(...Buffer.from("GIF89a"));
  u16(WIDTH);
  u16(HEIGHT);
  bytes.push(0xf7, 0, 0);
  for (const [r, g, b] of palette) {
    bytes.push(r, g, b);
  }
  bytes.push(0x21, 0xff, 0x0b, ...Buffer.from("NETSCAPE2.0"), 0x03, 0x01);
  u16(0); // loop forever
  bytes.push(0);
  for (const bgra of frames) {
    // Graphic control: clear to transparent before the next frame (so the
    // slide-in leaves no trails), with palette index 0 as transparent.
    bytes.push(0x21, 0xf9, 0x04, 0x09);
    u16(delayCs);
    bytes.push(TRANSPARENT, 0);
    bytes.push(0x2c);
    u16(0);
    u16(0);
    u16(WIDTH);
    u16(HEIGHT);
    bytes.push(0);
    const indices = new Uint8Array(WIDTH * HEIGHT);
    for (let p = 0, i = 0; p < indices.length; p++, i += 4) {
      if (bgra[i + 3] === 0) {
        indices[p] = TRANSPARENT;
        continue;
      }
      const key =
        ((bgra[i + 2] >> 3) << 10) | ((bgra[i + 1] >> 3) << 5) | (bgra[i] >> 3);
      indices[p] = nearest(key);
    }
    bytes.push(8);
    const data = lzw(indices, 8);
    for (let o = 0; o < data.length; o += 255) {
      const chunk = data.slice(o, o + 255);
      bytes.push(chunk.length, ...chunk);
    }
    bytes.push(0);
  }
  bytes.push(0x3b);
  return Buffer.from(bytes);
}

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  try {
    const win = new BrowserWindow({
      backgroundColor: "#00000000",
      height: HEIGHT,
      show: false,
      transparent: true,
      useContentSize: true,
      webPreferences: { offscreen: true },
      width: WIDTH,
    });
    win.webContents.setZoomFactor(1);
    await win.loadFile(path.join(__dirname, "splash.html"));
    const iconData = `data:image/png;base64,${fs.readFileSync(iconPath).toString("base64")}`;
    await win.webContents.executeJavaScript(
      `new Promise((r) => { const img = document.getElementById("img"); img.onload = r; img.src = ${JSON.stringify(iconData)}; })`
    );
    await win.webContents.executeJavaScript(
      `document.getElementById("name").textContent = ${JSON.stringify(appConfig.name)}`
    );
    await new Promise((r) => setTimeout(r, 300));

    const frames = [];
    for (let f = 0; f < FRAMES; f++) {
      const t = (f / FRAMES) * LOOP_SECONDS;
      await win.webContents.executeJavaScript(
        `render(${t}); new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`
      );
      const image = await win.webContents.capturePage();
      const size = image.getSize();
      if (size.width !== WIDTH || size.height !== HEIGHT) {
        throw new Error(`unexpected frame size ${size.width}x${size.height}`);
      }
      frames.push(flattenAlpha(image.toBitmap()));
    }
    const gif = writeGif(frames, Math.round(100 / FPS));
    fs.writeFileSync(outPath, gif);
    console.log(
      `wrote ${outPath}: ${FRAMES} frames, ${(gif.length / 1024).toFixed(0)} KB`
    );
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
  app.exit(process.exitCode ?? 0);
});
