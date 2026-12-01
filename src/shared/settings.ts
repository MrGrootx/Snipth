import { z } from "zod";
import { APP } from "./app-config";

export const IMAGE_FORMATS = ["png", "jpg"] as const;

export const MIN_STROKE_SIZE = 1;
export const MAX_STROKE_SIZE = 30;

export const settingsSchema = z.object({
  askWhereToSave: z.boolean(),
  copyOnSave: z.boolean(),
  drawColor: z.string().regex(/^#[0-9a-f]{6}$/iu),
  drawSize: z.number().int().min(MIN_STROKE_SIZE).max(MAX_STROKE_SIZE),
  fileNamePattern: z.string().trim().min(1),
  hotkey: z.string().min(1),
  imageFormat: z.enum(IMAGE_FORMATS),
  launchAtLogin: z.boolean(),
  replaceSnipShortcut: z.boolean(),
  saveDirectory: z.string().min(1),
  showMagnifier: z.boolean(),
  showNotifications: z.boolean(),
});

export const settingsPatchSchema = settingsSchema.partial();

export type Settings = z.infer<typeof settingsSchema>;
export type SettingsPatch = z.infer<typeof settingsPatchSchema>;
export type ImageFormat = Settings["imageFormat"];

export const DEFAULT_FILE_NAME_PATTERN = `${APP.name} {YYYY}-{MM}-{DD} at {HH}.{mm}.{ss}`;

export function defaultHotkey(platform: NodeJS.Platform) {
  return platform === "darwin" ? "Command+Shift+X" : "PrintScreen";
}

export function fallbackHotkey(platform: NodeJS.Platform) {
  return platform === "darwin" ? "Command+Shift+X" : "Control+Shift+X";
}

export const SNIP_ACCELERATOR = "Super+Shift+S";

export function createDefaultSettings(options: {
  platform: NodeJS.Platform;
  picturesDirectory: string;
}): Settings {
  return {
    askWhereToSave: false,
    copyOnSave: true,
    drawColor: "#ef4444",
    drawSize: 4,
    fileNamePattern: DEFAULT_FILE_NAME_PATTERN,
    hotkey: defaultHotkey(options.platform),
    imageFormat: "png",
    launchAtLogin: false,
    replaceSnipShortcut: options.platform === "win32",
    saveDirectory: options.picturesDirectory,
    showMagnifier: true,
    showNotifications: true,
  };
}
