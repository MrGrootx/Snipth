import { dialog, shell, systemPreferences } from "electron";
import type { ScreenAccess } from "@/shared/capture";

const MAC_SCREEN_PRIVACY_URL =
  "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture";

/**
 * macOS only hands out real screen pixels once the user allows Screen
 * Recording; without it captures contain just the wallpaper. Windows has no
 * such gate.
 */
export function getScreenAccess(): ScreenAccess {
  if (process.platform !== "darwin") {
    return "granted";
  }

  const status = systemPreferences.getMediaAccessStatus("screen");
  if (status === "granted") {
    return "granted";
  }
  // "not-determined" means macOS will ask on the first capture attempt.
  return status === "not-determined" ? "unknown" : "denied";
}

export function openScreenAccessSettings() {
  if (process.platform === "darwin") {
    shell.openExternal(MAC_SCREEN_PRIVACY_URL);
  }
}

/** Explains a missing permission and offers to open System Settings. */
export async function explainMissingScreenAccess() {
  const { response } = await dialog.showMessageBox({
    buttons: ["Open System Settings", "Cancel"],
    cancelId: 1,
    defaultId: 0,
    detail:
      "Allow Sniply under System Settings → Privacy & Security → Screen Recording, then restart Sniply.",
    message: "Sniply needs permission to record the screen.",
    type: "warning",
  });

  if (response === 0) {
    openScreenAccessSettings();
  }
}
