import type { Display } from "electron";
import { BrowserWindow } from "electron";
import { APP } from "@/shared/app-config";
import { VIEWS } from "@/shared/capture";
import { appIcon } from "../app-icon";
import { loadView, secureWebPreferences } from "../renderer-url";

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
    type: isMac ? "panel" : undefined,
    webPreferences: secureWebPreferences(),
  });

  window.setAlwaysOnTop(true, "screen-saver");
  if (isMac) {
    window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  loadView(window, VIEWS.editor);
  return window;
}

export function revealOverlayWindow(window: BrowserWindow, display: Display) {
  window.setBounds(display.bounds);
  window.showInactive();
  window.setBounds(display.bounds);
}
