import { app, Menu, nativeImage, shell, Tray } from "electron";
import trayIconUrl from "@/assets/tray-icon.png?inline";
import templateIcon2xUrl from "@/assets/tray-icon-template@2x.png?inline";
import templateIconUrl from "@/assets/tray-icon-template.png?inline";
import { formatAccelerator } from "@/shared/accelerator";
import { captureService } from "./capture/capture-service";
import { captureHotkey } from "./hotkey";
import { t } from "./i18n";
import { pinService } from "./output/pin-service";
import { settingsStore } from "./settings-store";

const isMac = process.platform === "darwin";

let tray: Tray | null = null;

function createIcon() {
  if (!isMac) {
    return nativeImage.createFromDataURL(trayIconUrl);
  }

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
      label: `${t("tray.capture")}${hotkeyLabel}`,
    },
    { type: "separator" },
    {
      click: () => pinService.closeAll(),
      enabled: pinService.count > 0,
      label: t("tray.closePins"),
    },
    {
      click: () => shell.openPath(settingsStore.get().saveDirectory),
      label: t("tray.openFolder"),
    },
    { click: showMainWindow, label: t("tray.open") },
    { type: "separator" },
    { click: () => app.quit(), label: t("tray.quit") },
  ]);
}

export function createTray(showMainWindow: () => void) {
  tray = new Tray(createIcon());
  tray.setToolTip(t("appName"));

  const openMenu = () => tray?.popUpContextMenu(buildMenu(showMainWindow));
  tray.on("right-click", openMenu);
  if (isMac) {
    tray.on("click", openMenu);
  } else {
    tray.on("click", () => captureService.start());
  }

  return tray;
}
