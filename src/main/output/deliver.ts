import path from "node:path";
import type { NativeImage } from "electron";
import { settingsStore } from "../settings-store";
import { copyImage, notify, saveImage } from "./image-output";

function notifyFailure(title: string, error: unknown) {
  console.error(title, error);
  notify({
    body: error instanceof Error ? error.message : String(error),
    kind: "error",
    settings: { ...settingsStore.get(), showNotifications: true },
    title,
  });
}

export async function deliverToClipboard(image: NativeImage) {
  try {
    await copyImage(image);
    notify({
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
      body: path.basename(filePath),
      revealPath: filePath,
      settings,
      title: settings.copyOnSave
        ? "Screenshot saved and copied"
        : "Screenshot saved",
    });
  } catch (error) {
    notifyFailure("Could not save the screenshot", error);
  }
}
