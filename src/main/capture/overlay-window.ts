import type { Display } from "electron";
import { BrowserWindow } from "electron";
import { VIEWS } from "@/shared/capture";
import { loadView, secureWebPreferences } from "../renderer-url";

const isMac = process.platform === "darwin";

/**
 * Creates the borderless window that covers one display while the user
 * selects and annotates. It stays hidden until its renderer reports that the
 * screenshot is painted, so the user never sees an empty frame.
 */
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
    maximizable: false,
    minimizable: false,
    movable: false,
    resizable: false,
    roundedCorners: false,
    show: false,
    skipTaskbar: true,
    thickFrame: false,
    title: "Sniply capture",
    // A macOS panel can float above other apps' full-screen spaces.
    type: isMac ? "panel" : undefined,
    webPreferences: secureWebPreferences(),
  });

  // "screen-saver" is the highest level, above the taskbar and the menu bar.
  window.setAlwaysOnTop(true, "screen-saver");
  if (isMac) {
    window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  loadView(window, VIEWS.editor);
  return window;
}

/** Shows an overlay exactly over its display. */
export function revealOverlayWindow(window: BrowserWindow, display: Display) {
  // On Windows, a window created on a display with a different scale factor
  // than the primary one can be sized wrongly; re-applying the bounds once it
  // is on the right display fixes that.
  window.setBounds(display.bounds);
  window.showInactive();
  window.setBounds(display.bounds);
}
