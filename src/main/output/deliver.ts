import path from "node:path";
import type { NativeImage } from "electron";
import { settingsStore } from "../settings-store";
import { copyImage, notify, revealFile, saveImage } from "./image-output";

function notifyFailure(title: string, error: unknown) {
  console.error(title, error);
  notify({
    body: error instanceof Error ? error.message : String(error),
    // Failures are always worth showing, whatever the notification setting.
    settings: { ...settingsStore.get(), showNotifications: true },
    title,
  });
}

/** Copies a finished capture and lets the user know. */
export async function deliverToClipboard(image: NativeImage) {
  try {
    await copyImage(image);
    notify({
      body: "Paste it anywhere with Ctrl+V / ⌘V.",
      settings: settingsStore.get(),
      title: "Screenshot copied",
    });
  } catch (error) {
    notifyFailure("Could not copy the screenshot", error);
  }
}

/** Saves a finished capture (optionally also copying it) and lets the user know. */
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
      body: `${path.basename(filePath)} — click to show in folder.`,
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
