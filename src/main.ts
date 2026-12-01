import { app, globalShortcut, ipcMain } from "electron";
import started from "electron-squirrel-startup";
import { IPC_CHANNELS, inDevelopment } from "./constants";
import { applyAppIdentity } from "./main/app-identity";
import { showMainWindow } from "./main/app-window";
import { captureService } from "./main/capture/capture-service";
import { nativeCapture } from "./main/capture/native-capture";
import {
  handleGalleryProtocol,
  registerGalleryScheme,
} from "./main/gallery/gallery-protocol";
import { captureHotkey } from "./main/hotkey";
import { toastService } from "./main/output/toast-service";
import { settingsStore } from "./main/settings-store";
import { snipShortcut } from "./main/shortcuts/snip-shortcut";
import { createTray } from "./main/tray";
import type { Settings } from "./shared/settings";

const isMac = process.platform === "darwin";
const START_HIDDEN_FLAG = "--hidden";

function applySettings(next: Settings, previous?: Settings) {
  if (next.hotkey !== previous?.hotkey) {
    const bound = captureHotkey.bind(next.hotkey, () => captureService.start());
    if (!bound) {
      console.warn(`Could not register the capture hotkey "${next.hotkey}".`);
    }
  }

  if (next.replaceSnipShortcut !== previous?.replaceSnipShortcut) {
    snipShortcut.configure(next.replaceSnipShortcut, () =>
      captureService.start()
    );
  }

  if (next.launchAtLogin !== previous?.launchAtLogin) {
    app.setLoginItemSettings({
      args: [START_HIDDEN_FLAG],
      openAtLogin: next.launchAtLogin,
    });
  }
}

function launchedAtLogin() {
  if (isMac) {
    return app.getLoginItemSettings().wasOpenedAtLogin;
  }
  return process.argv.includes(START_HIDDEN_FLAG);
}

async function setupIpc() {
  const { rpcHandler } = await import("./ipc/handler");

  ipcMain.on(IPC_CHANNELS.START_ORPC_SERVER, (event) => {
    const [serverPort] = event.ports;

    serverPort.start();
    rpcHandler.upgrade(serverPort, { context: { sender: event.sender } });
  });
}

async function installDevTools() {
  try {
    const { installExtension, REACT_DEVELOPER_TOOLS } = await import(
      "electron-devtools-installer"
    );
    await installExtension(REACT_DEVELOPER_TOOLS);
  } catch {
    console.error("Failed to install React DevTools.");
  }
}

function start() {
  registerGalleryScheme();

  app.on("second-instance", () => showMainWindow());

  app.whenReady().then(async () => {
    try {
      await setupIpc();
      handleGalleryProtocol();

      applySettings(settingsStore.get());
      settingsStore.onChange(applySettings);

      createTray(showMainWindow);
      captureService.prepare();
      toastService.prepare();
      if (!launchedAtLogin()) {
        showMainWindow();
      }

      if (inDevelopment) {
        await installDevTools();
      }
    } catch (error) {
      console.error("Error during app initialization:", error);
    }
  });

  const keepRunningInTray = () => undefined;
  app.on("window-all-closed", keepRunningInTray);

  app.on("activate", () => showMainWindow());

  app.on("will-quit", () => {
    globalShortcut.unregisterAll();
    snipShortcut.dispose();
    nativeCapture.dispose();
  });
}

// Name, data folder and app ID come first: the single-instance lock below
// lives in the data folder.
applyAppIdentity();

// `started` is true when the installer runs the app once to create shortcuts
// (and on update/uninstall). Those runs, and a second copy of the app, must
// quit without opening windows: the installer keeps its animation on screen
// until that process exits. The squirrel check comes first so an installer
// run never takes the single-instance lock.
if (started || !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  start();
}
