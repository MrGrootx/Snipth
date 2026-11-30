import path from "node:path";
import type { BrowserWindow } from "electron";
import type { View } from "@/shared/capture";
import { getBasePath } from "@/utils/path";

export function preloadPath() {
  return path.join(getBasePath(), "preload.cjs");
}

/** Loads the shared renderer bundle into a window and tells it which view to show. */
export function loadView(window: BrowserWindow, view: View) {
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    const url = new URL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
    url.searchParams.set("view", view);
    return window.loadURL(url.toString());
  }

  return window.loadFile(
    path.join(getBasePath(), `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    { query: { view } }
  );
}

/** Web preferences shared by every Sniply window. */
export function secureWebPreferences(): Electron.WebPreferences {
  return {
    contextIsolation: true,
    nodeIntegration: false,
    preload: preloadPath(),
    sandbox: true,
  };
}
