// Renders the app's icons from src/assets/icon.svg.
// Run with: pnpm icons   (uses Electron's own renderer, no extra tools)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow } from "electron";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceSvg = readFileSync(path.join(root, "src/assets/icon.svg"), "utf8");
const appIconDir = path.join(root, "assets");
const trayIconDir = path.join(root, "src/assets");

/**
 * The macOS menu bar wants a black, background-free "template" image that it
 * recolours itself. Fine details (dashes, handles) disappear at 16px, so the
 * template keeps only the bold shapes.
 */
const TEMPLATE_REMOVALS = [
  /<rect id="tile-shape"[^>]*\/>/u,
  /<rect id="tile-rim"[^>]*\/>/u,
  /<rect id="dashes"[^>]*\/>/u,
  /<g id="handles"[\s\S]*?<\/g>/u,
];

function templateSvg(svg) {
  return TEMPLATE_REMOVALS.reduce(
    (text, pattern) => text.replace(pattern, ""),
    svg
  )
    .replaceAll("#f5f5f7", "#000000")
    .replace('stroke="#141416"', 'stroke="none"');
}

async function renderPng(window, svg, size) {
  const source = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  const dataUrl = await window.webContents.executeJavaScript(`(async () => {
    const image = new Image();
    image.src = ${JSON.stringify(source)};
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = ${size};
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, ${size}, ${size});
    return canvas.toDataURL("image/png");
  })()`);
  return Buffer.from(dataUrl.split(",")[1], "base64");
}

/** Windows .ico holding PNG images (supported since Windows Vista). */
function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  let offset = 6 + images.length * 16;
  const entries = images.map(({ size, png }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...images.map(({ png }) => png)]);
}

/** macOS .icns holding PNG images. */
function buildIcns(images) {
  const types = {
    16: "icp4",
    32: "icp5",
    64: "icp6",
    128: "ic07",
    256: "ic08",
    512: "ic09",
    1024: "ic10",
  };
  const chunks = images
    .filter(({ size }) => types[size])
    .map(({ size, png }) => {
      const head = Buffer.alloc(8);
      head.write(types[size], 0, "ascii");
      head.writeUInt32BE(png.length + 8, 4);
      return Buffer.concat([head, png]);
    });
  const body = Buffer.concat(chunks);
  const head = Buffer.alloc(8);
  head.write("icns", 0, "ascii");
  head.writeUInt32BE(body.length + 8, 4);
  return Buffer.concat([head, body]);
}

app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false });
  await window.loadURL("data:text/html,<!doctype html><title>icons</title>");

  const render = async (svg, sizes) =>
    Promise.all(
      sizes.map(async (size) => ({
        png: await renderPng(window, svg, size),
        size,
      }))
    );

  mkdirSync(appIconDir, { recursive: true });
  const appIcons = await render(
    sourceSvg,
    [16, 24, 32, 48, 64, 128, 256, 512, 1024]
  );
  const bySize = (size) => appIcons.find((icon) => icon.size === size).png;

  writeFileSync(path.join(appIconDir, "icon.png"), bySize(1024));
  writeFileSync(
    path.join(appIconDir, "icon.ico"),
    buildIco(appIcons.filter(({ size }) => size <= 256))
  );
  writeFileSync(path.join(appIconDir, "icon.icns"), buildIcns(appIcons));

  // Tray: the full tile on Windows, a template glyph on macOS.
  writeFileSync(path.join(trayIconDir, "tray-icon.png"), bySize(32));
  const [template1x, template2x] = await render(
    templateSvg(sourceSvg),
    [16, 32]
  );
  writeFileSync(
    path.join(trayIconDir, "tray-icon-template.png"),
    template1x.png
  );
  writeFileSync(
    path.join(trayIconDir, "tray-icon-template@2x.png"),
    template2x.png
  );

  console.log("Icons written to assets/ and src/assets/");
  app.quit();
});
