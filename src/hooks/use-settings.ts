import { useCallback, useEffect, useState } from "react";
import {
  chooseSaveDirectory,
  getSettings,
  getShortcutsStatus,
  resetSettings,
  updateSettings,
} from "@/actions/settings";
import type { Settings, SettingsPatch } from "@/shared/settings";
import type { ShortcutsStatus } from "@/shared/shortcuts";

let lastSettings: Settings | null = null;
let lastShortcuts: ShortcutsStatus | null = null;

/** The Win + Shift + S helper takes a moment to start; re-check briefly. */
const STATUS_RECHECK_MS = [400, 1200, 3000];

export function useSettings() {
  const [settings, setSettings] = useState<Settings | null>(lastSettings);
  const [shortcuts, setShortcuts] = useState<ShortcutsStatus | null>(
    lastShortcuts
  );

  const loadShortcuts = useCallback(async () => {
    const next = await getShortcutsStatus();
    lastShortcuts = next;
    setShortcuts(next);
  }, []);

  const refresh = useCallback(async () => {
    const next = await getSettings();
    lastSettings = next;
    setSettings(next);
    await loadShortcuts();
  }, [loadShortcuts]);

  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);

  const apply = useCallback(
    async (change: Promise<Settings>) => {
      const next = await change;
      lastSettings = next;
      setSettings(next);
      await loadShortcuts();
      for (const delay of STATUS_RECHECK_MS) {
        setTimeout(loadShortcuts, delay);
      }
    },
    [loadShortcuts]
  );

  return {
    chooseFolder: () => apply(chooseSaveDirectory()),
    hotkey: shortcuts?.hotkey ?? null,
    refreshShortcuts: loadShortcuts,
    reset: () => apply(resetSettings()),
    settings,
    snip: shortcuts?.snip ?? null,
    update: (patch: SettingsPatch) => apply(updateSettings(patch)),
  };
}
