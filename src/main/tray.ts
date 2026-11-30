import { app, Menu, nativeImage, shell, Tray } from "electron";
import trayIconUrl from "@/assets/tray-icon.png?inline";
import templateIcon2xUrl from "@/assets/tray-icon-template@2x.png?inline";
import templateIconUrl from "@/assets/tray-icon-template.png?inline";
import { formatAccelerator } from "@/shared/accelerator";
import { captureService } from "./capture/capture-service";
import { captureHotkey } from "./hotkey";
import { pinService } from "./output/pin-service";
import { settingsStore } from "./settings-store";

const isMac = process.platform === "darwin";
const DELAYS = [3, 5, 10] as const;

let tray: Tray | null = null;

function createIcon() {
  if (!isMac) {
    return nativeImage.createFromDataURL(trayIconUrl);
  }

  // A template image is recoloured by macOS to match light/dark menu bars.
  const icon = nativeImage.createFromDataURL(templateIconUrl);
  icon.addRepresentation({ dataURL: templateIcon2xUrl, scaleFactor: 2 });
  icon.setTemplateImage(true);
  return icon;
}

function buildMenu(showMainWindow: () => void) {
  const { accelerator, active } = captureHotkey.status;
  const hotkeyLabel =
    accelerator && active
      ? `  (${formatAccelerator(accelerator, isMac).join(isMac ? "" : "+")})`
      : "";

  return Menu.buildFromTemplate([
    {
      click: () => captureService.start(),
      enabled: !captureService.isBusy,
      label: `Take screenshot${hotkeyLabel}`,
    },
    {
      enabled: !captureService.isBusy,
      label: "Take screenshot after",
      submenu: DELAYS.map((seconds) => ({
        click: () => captureService.start(seconds),
        label: `${seconds} seconds`,
      })),
    },
    { type: "separator" },
    {
      click: () => pinService.closeAll(),
      enabled: pinService.count > 0,
      label: "Close all pins",
    },
    {
      click: () => shell.openPath(settingsStore.get().saveDirectory),
      label: "Open screenshots folder",
    },
    { click: showMainWindow, label: "Open Sniply" },
    { type: "separator" },
    { click: () => app.quit(), label: "Quit Sniply" },
  ]);
}

/** Puts Sniply in the system tray / menu bar so it can live in the background. */
export function createTray(showMainWindow: () => void) {
  tray = new Tray(createIcon());
  tray.setToolTip("Sniply");

  // Rebuild on open so labels (hotkey, busy state, pin count) stay current.
  const openMenu = () => tray?.popUpContextMenu(buildMenu(showMainWindow));
  tray.on("right-click", openMenu);
  if (isMac) {
    tray.on("click", openMenu);
  } else {
    // On Windows a left click on a tray icon conventionally triggers the
    // main action.
    tray.on("click", () => captureService.start());
  }

  return tray;
}
