import { app } from "electron";

const INSTALLED_APP_ID = "com.squirrel.Sniply.Sniply";
const DEV_APP_ID = "com.sniply.app";

export function applyAppIdentity() {
  app.setAppUserModelId(app.isPackaged ? INSTALLED_APP_ID : DEV_APP_ID);
}
