import path from "node:path";
import type { NativeImage } from "electron";
import { settingsStore } from "../settings-store";
import { copyImage, notify, revealFile, saveImage } from "./image-output";

function notifyFailure(title: string, error: unknown) {
  console.error(title, error);
  notify({
    body: error instanceof Error ? error.message : String(error),
    settings: { ...settingsStore.get(), showNotifications: true },
    title,
  });
}

const PASTE_KEYS = process.platform === "darwin" ? "⌘V" : "Ctrl+V";

function dimensions(image: NativeImage) {
  const { height, width } = image.getSize();
  return `${width} × ${height}`;
}

export async function deliverToClipboard(image: NativeImage) {
  try {
    await copyImage(image);
    notify({
      body: `Your ${dimensions(image)} screenshot is ready. Press ${PASTE_KEYS} to paste it into any app.`,
      settings: settingsStore.get(),
      title: "Screenshot copied",
    });
  } catch (error) {
    notifyFailure("Could not copy the screenshot", error);
  }
}

export async function deliverToDisk(image: NativeImage) {
  const settings = settingsStore.get();

  try {
    const filePath = await saveImage(image, settings);
    if (!filePath) {
      return;
    }
    if (settings.copyOnSave) {
      await copyImage(image);
    }
    notify({
      body: `Saved as ${path.basename(filePath)} (${dimensions(image)}).${settings.copyOnSave ? ` Also copied: press ${PASTE_KEYS} to paste.` : ""} Click to open the folder.`,
      onClick: () => revealFile(filePath),
      settings,
      title: settings.copyOnSave
        ? "Screenshot saved and copied"
        : "Screenshot saved",
    });
  } catch (error) {
    notifyFailure("Could not save the screenshot", error);
  }
}
