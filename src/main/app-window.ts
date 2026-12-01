import { app, BrowserWindow } from "electron";
import { APP } from "@/shared/app-config";
import { VIEWS } from "@/shared/capture";
import { appIcon } from "./app-icon";
import { loadView, secureWebPreferences } from "./renderer-url";

const isMac = process.platform === "darwin";

let mainWindow: BrowserWindow | null = null;
let quitting = false;

app.on("before-quit", () => {
  quitting = true;
});

function createMainWindow() {
  const window = new BrowserWindow({
    backgroundColor: "#0a0a0a",
    height: 700,
    icon: isMac ? undefined : appIcon(),
    minHeight: 520,
    minWidth: 720,
    show: false,
    title: APP.name,
    titleBarStyle: isMac ? "hiddenInset" : "hidden",
    trafficLightPosition: isMac ? { x: 12, y: 12 } : undefined,
    webPreferences: secureWebPreferences(),
    width: 1080,
  });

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
