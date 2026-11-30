import { dialog, shell } from "electron";
import { captureHotkey } from "@/main/hotkey";
import { settingsStore } from "@/main/settings-store";
import { settingsPatchSchema } from "@/shared/settings";
import { procedure, withWindow } from "../context";

export const get = procedure.handler(() => settingsStore.get());

export const update = procedure
  .input(settingsPatchSchema)
  .handler(({ input }) => settingsStore.update(input));

export const reset = procedure.handler(() => settingsStore.reset());

export const hotkeyStatus = procedure.handler(() => captureHotkey.status);

export const chooseSaveDirectory = procedure
  .use(withWindow)
  .handler(async ({ context }) => {
    const result = await dialog.showOpenDialog(context.window, {
      defaultPath: settingsStore.get().saveDirectory,
      properties: ["openDirectory", "createDirectory"],
      title: "Choose where screenshots are saved",
    });
    const [directory] = result.filePaths;
    if (result.canceled || !directory) {
      return settingsStore.get();
    }
    return settingsStore.update({ saveDirectory: directory });
  });

export const openSaveDirectory = procedure.handler(async () => {
  const directory = settingsStore.get().saveDirectory;
  // `openPath` resolves to an error message instead of throwing.
  const error = await shell.openPath(directory);
  return { error: error || null };
});
