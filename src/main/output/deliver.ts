import path from "node:path";
import { t } from "../i18n";
import { settingsStore } from "../settings-store";
import { copyImage, notify, saveImage } from "./image-output";
import type { Screenshot } from "./screenshot";

function notifyFailure(title: string, error: unknown) {
  console.error(title, error);
  notify({
    body: error instanceof Error ? error.message : String(error),
    kind: "error",
    settings: { ...settingsStore.get(), showNotifications: true },
    title,
  });
}

export async function deliverToClipboard(shot: Screenshot) {
  try {
    await copyImage(shot);
    notify({
      settings: settingsStore.get(),
      title: t("toast.copied"),
    });
  } catch (error) {
    notifyFailure(t("toast.copyFailed"), error);
  }
}

export async function deliverToDisk(shot: Screenshot) {
  const settings = settingsStore.get();

  try {
    const filePath = await saveImage(shot, settings);
    if (!filePath) {
      return;
    }
    if (settings.copyOnSave) {
      await copyImage(shot);
    }
    notify({
      body: path.basename(filePath),
      revealPath: filePath,
      settings,
      title: settings.copyOnSave ? t("toast.savedAndCopied") : t("toast.saved"),
    });
  } catch (error) {
    notifyFailure(t("toast.saveFailed"), error);
  }
}
