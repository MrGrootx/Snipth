import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { NativeImage } from "electron";
import {
  BrowserWindow,
  ClipboardItem,
  clipboard,
  dialog,
  Notification,
  shell,
} from "electron";
import { formatFileName } from "@/shared/file-name";
import type { ImageFormat, Settings } from "@/shared/settings";

const JPEG_QUALITY = 92;

export function copyImage(image: NativeImage) {
  const png = new Blob([new Uint8Array(image.toPNG())], { type: "image/png" });
  return clipboard.write([new ClipboardItem({ "image/png": png })]);
}

/**
 * Saves an image according to the user's settings. Returns the written path,
 * or `null` when the user dismissed the "Save as" dialog.
 */
export async function saveImage(
  image: NativeImage,
  settings: Settings
): Promise<string | null> {
  const fileName = `${formatFileName(settings.fileNamePattern)}.${settings.imageFormat}`;
  const target = settings.askWhereToSave
    ? await askForPath(path.join(settings.saveDirectory, fileName))
    : uniquePath(settings.saveDirectory, fileName);

  if (!target) {
    return null;
  }

  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(
    target,
    encode(image, formatOf(target, settings.imageFormat))
  );
  return target;
}

export function notify(options: {
  body: string;
  onClick?: () => void;
  settings: Settings;
  title: string;
}) {
  if (!(options.settings.showNotifications && Notification.isSupported())) {
    return;
  }

  const notification = new Notification({
    body: options.body,
    silent: true,
    title: options.title,
  });
  if (options.onClick) {
    notification.on("click", options.onClick);
  }
  notification.show();
}

export function revealFile(filePath: string) {
  shell.showItemInFolder(filePath);
}

function encode(image: NativeImage, format: ImageFormat) {
  return format === "jpg" ? image.toJPEG(JPEG_QUALITY) : image.toPNG();
}

/** Honours an extension typed into the Save dialog, e.g. switching to .jpg. */
function formatOf(filePath: string, fallback: ImageFormat): ImageFormat {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === ".jpg" || extension === ".jpeg") {
    return "jpg";
  }
  if (extension === ".png") {
    return "png";
  }
  return fallback;
}

async function askForPath(defaultPath: string) {
  const options: Electron.SaveDialogOptions = {
    defaultPath,
    filters: [
      { extensions: ["png"], name: "PNG image" },
      { extensions: ["jpg", "jpeg"], name: "JPEG image" },
    ],
  };
  const parent = BrowserWindow.getFocusedWindow();
  const result = parent
    ? await dialog.showSaveDialog(parent, options)
    : await dialog.showSaveDialog(options);

  return result.canceled ? null : (result.filePath ?? null);
}

/** Adds " (2)", " (3)", … when a capture with the same name already exists. */
function uniquePath(directory: string, fileName: string) {
  const extension = path.extname(fileName);
  const base = fileName.slice(0, -extension.length);

  let candidate = path.join(directory, fileName);
  for (let copy = 2; existsSync(candidate); copy += 1) {
    candidate = path.join(directory, `${base} (${copy})${extension}`);
  }
  return candidate;
}
