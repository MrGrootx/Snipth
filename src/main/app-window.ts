import { app, BrowserWindow, nativeImage } from "electron";
import appIconUrl from "@/assets/tray-icon.png?inline";
import { VIEWS } from "@/shared/capture";
import { loadView, secureWebPreferences } from "./renderer-url";

const isMac = process.platform === "darwin";

let mainWindow: BrowserWindow | null = null;
let quitting = false;

app.on("before-quit", () => {
  quitting = true;
});

function createMainWindow() {
  const window = new BrowserWindow({
    // Matches the default dark theme so the window never flashes white.
    backgroundColor: "#0a0a0a",
    height: 700,
    // Packaged builds take the icon from the executable; this covers dev runs.
    icon: isMac ? undefined : nativeImage.createFromDataURL(appIconUrl),
    minHeight: 520,
    minWidth: 720,
    show: false,
    title: "Sniply",
    titleBarStyle: isMac ? "hiddenInset" : "hidden",
    trafficLightPosition: isMac ? { x: 12, y: 12 } : undefined,
    webPreferences: secureWebPreferences(),
    width: 1080,
  });

  // Closing the window keeps Sniply running in the tray; quitting is done
  // from the tray menu (or ⌘Q on macOS).
  window.on("close", (event) => {
    if (!quitting) {
      event.preventDefault();
      window.hide();
    }
  });
  window.on("closed", () => {
    mainWindow = null;
  });
  window.once("ready-to-show", () => window.show());

  loadView(window, VIEWS.main);
  return window;
}

export function showMainWindow() {
  if (!mainWindow) {
    mainWindow = createMainWindow();
    return mainWindow;
  }

  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
  return mainWindow;
}

export function getMainWindow() {
  return mainWindow;
}
