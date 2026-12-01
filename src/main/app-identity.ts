import { cpSync, existsSync } from "node:fs";
import path from "node:path";
import { app } from "electron";
import { APP } from "@/shared/app-config";

/** What's worth keeping from a former name's data folder. */
const CARRIED_OVER = ["settings.json", "gallery-index.json", "Local Storage"];

export function applyAppIdentity() {
  app.setName(APP.name);
  // An explicit --user-data-dir (used by tests and for separate profiles)
  // wins; otherwise the data folder follows the app's name.
  if (!app.commandLine.hasSwitch("user-data-dir")) {
    const userData = path.join(app.getPath("appData"), APP.name);
    carryOverFormerData(userData);
    app.setPath("userData", userData);
  }

  app.setAppUserModelId(
    app.isPackaged ? `com.squirrel.${APP.name}.${APP.name}` : APP.appId
  );
}

function carryOverFormerData(userData: string) {
  if (existsSync(userData)) {
    return;
  }
  const former = APP.formerNames
    .map((name) => path.join(app.getPath("appData"), name))
    .find((folder) => existsSync(folder));
  if (!former) {
    return;
  }
  for (const item of CARRIED_OVER) {
    const source = path.join(former, item);
    if (!existsSync(source)) {
      continue;
    }
    try {
      cpSync(source, path.join(userData, item), { recursive: true });
    } catch (error) {
      console.warn(`[app] could not carry over ${item}:`, error);
    }
  }
  console.info(`[app] carried settings over from ${former}`);
}
