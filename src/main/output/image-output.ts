import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { BrowserWindow, ClipboardItem, clipboard, dialog } from "electron";
import { formatFileName } from "@/shared/file-name";
import type { ImageFormat, Settings } from "@/shared/settings";
import { t } from "../i18n";
import type { Screenshot } from "./screenshot";
import { toastService } from "./toast-service";

const JPEG_QUALITY = 92;

export function copyImage(shot: Screenshot) {
  const png = new Blob([new Uint8Array(shot.png)], { type: "image/png" });
  return clipboard.write([new ClipboardItem({ "image/png": png })]);
}

export async function saveImage(
  shot: Screenshot,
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
  await writeFile(target, encode(shot, formatOf(target, settings.imageFormat)));
  return target;
}

export function notify(options: {
  body?: string;
  kind?: "success" | "error";
  revealPath?: string;
  settings: Settings;
  title: string;
}) {
  if (!options.settings.showNotifications) {
    return;
  }
  toastService.show(
    {
      description: options.body,
      kind: options.kind ?? "success",
      title: options.title,
    },
    options.revealPath
  );
}

function encode(shot: Screenshot, format: ImageFormat) {
  return format === "jpg" ? shot.image.toJPEG(JPEG_QUALITY) : shot.png;
}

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
      { extensions: ["png"], name: t("dialogs.pngImage") },
      { extensions: ["jpg", "jpeg"], name: t("dialogs.jpegImage") },
    ],
  };
  const parent = BrowserWindow.getFocusedWindow();
  const result = parent
    ? await dialog.showSaveDialog(parent, options)
    : await dialog.showSaveDialog(options);

  return result.canceled ? null : (result.filePath ?? null);
}

function uniquePath(directory: string, fileName: string) {
  const extension = path.extname(fileName);
  const base = fileName.slice(0, -extension.length);

  let candidate = path.join(directory, fileName);
  for (let copy = 2; existsSync(candidate); copy += 1) {
    candidate = path.join(directory, `${base} (${copy})${extension}`);
  }
  return candidate;
}
