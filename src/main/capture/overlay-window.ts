import type { Display } from "electron";
import { BrowserWindow } from "electron";
import { APP } from "@/shared/app-config";
import { VIEWS } from "@/shared/capture";
import { appIcon } from "../app-icon";
import { loadView, secureWebPreferences } from "../renderer-url";
import { nativeCapture } from "./native-capture";

const isMac = process.platform === "darwin";

export function createOverlayWindow(display: Display) {
  const window = new BrowserWindow({
    ...display.bounds,
    alwaysOnTop: true,
    backgroundColor: "#000000",
    enableLargerThanScreen: true,
    focusable: true,
    frame: false,
    fullscreenable: false,
    hasShadow: false,
    icon: isMac ? undefined : appIcon(),
    maximizable: false,
    minimizable: false,
    movable: false,
    resizable: false,
    roundedCorners: false,
    show: false,
    skipTaskbar: true,
    thickFrame: false,
    title: `${APP.name} capture`,
    type: isMac ? "panel" : "toolbar",
    webPreferences: {
      ...secureWebPreferences(),
      backgroundThrottling: false,
    },
  });

  window.setAlwaysOnTop(true, "screen-saver");
  if (isMac) {
    window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }


  window.setBounds(display.bounds);
  window.setBounds(display.bounds);

  nativeCapture
    .disableShowAnimation(window)
    .catch((error) =>
      console.warn("[capture] could not turn off the show animation:", error)
    );
  loadView(window, VIEWS.editor);
  return window;
}

export function revealOverlayWindow(window: BrowserWindow, display: Display) {
  window.setBounds(display.bounds);
  window.showInactive();
  window.setBounds(display.bounds);
  window.webContents.invalidate();
}
