import { dialog, shell, systemPreferences } from "electron";
import type { ScreenAccess } from "@/shared/capture";
import { t } from "../i18n";

const MAC_SCREEN_PRIVACY_URL =
  "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture";

export function getScreenAccess(): ScreenAccess {
  if (process.platform !== "darwin") {
    return "granted";
  }

  const status = systemPreferences.getMediaAccessStatus("screen");
  if (status === "granted") {
    return "granted";
  }
  return status === "not-determined" ? "unknown" : "denied";
}

export function openScreenAccessSettings() {
  if (process.platform === "darwin") {
    shell.openExternal(MAC_SCREEN_PRIVACY_URL);
  }
}

export async function explainMissingScreenAccess() {
  const { response } = await dialog.showMessageBox({
    buttons: [t("home.screenAccessFix"), t("common.cancel")],
    cancelId: 1,
    defaultId: 0,
    detail: t("dialogs.screenAccessDetail"),
    message: t("dialogs.screenAccessMessage"),
    type: "warning",
  });

  if (response === 0) {
    openScreenAccessSettings();
  }
}
