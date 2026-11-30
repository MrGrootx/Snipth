import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { app } from "electron";
import type { Settings, SettingsPatch } from "@/shared/settings";
import {
  createDefaultSettings,
  settingsPatchSchema,
  settingsSchema,
} from "@/shared/settings";

type SettingsListener = (next: Settings, previous: Settings) => void;

function settingsFilePath() {
  return path.join(app.getPath("userData"), "settings.json");
}

function defaultSettings() {
  return createDefaultSettings({
    picturesDirectory: path.join(app.getPath("pictures"), "Sniply"),
    platform: process.platform,
  });
}

/** Persists user settings as JSON in the app's userData folder. */
class SettingsStore {
  private current: Settings | null = null;
  private readonly listeners = new Set<SettingsListener>();

  get(): Settings {
    if (!this.current) {
      this.current = readSettingsFile();
    }
    return this.current;
  }

  update(patch: SettingsPatch): Settings {
    const previous = this.get();
    const next = settingsSchema.parse({ ...previous, ...patch });

    this.current = next;
    writeSettingsFile(next);
    for (const listener of this.listeners) {
      listener(next, previous);
    }
    return next;
  }

  reset(): Settings {
    return this.update(defaultSettings());
  }

  onChange(listener: SettingsListener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

function readSettingsFile(): Settings {
  try {
    const raw: unknown = JSON.parse(readFileSync(settingsFilePath(), "utf8"));
    return settingsSchema.parse({ ...defaultSettings(), ...validFields(raw) });
  } catch {
    return defaultSettings();
  }
}

function writeSettingsFile(settings: Settings) {
  const target = settingsFilePath();
  const temp = `${target}.tmp`;

  mkdirSync(path.dirname(target), { recursive: true });
  // Write-then-rename so a crash never leaves a half-written file behind.
  writeFileSync(temp, JSON.stringify(settings, null, 2));
  renameSync(temp, target);
}

/**
 * Picks the stored values that are still valid, one field at a time, so a
 * single outdated or hand-edited field does not wipe the user's other choices.
 */
function validFields(raw: unknown): SettingsPatch {
  if (typeof raw !== "object" || raw === null) {
    return {};
  }

  const valid: Record<string, unknown> = {};
  for (const [key, schema] of Object.entries(settingsSchema.shape)) {
    const parsed = schema.safeParse((raw as Record<string, unknown>)[key]);
    if (parsed.success) {
      valid[key] = parsed.data;
    }
  }
  return settingsPatchSchema.parse(valid);
}

export const settingsStore = new SettingsStore();
