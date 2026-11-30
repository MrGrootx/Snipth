import { useCallback, useEffect, useState } from "react";
import {
  chooseSaveDirectory,
  getHotkeyStatus,
  getSettings,
  resetSettings,
  updateSettings,
} from "@/actions/settings";
import type { Settings, SettingsPatch } from "@/shared/settings";

interface HotkeyStatus {
  accelerator: string | null;
  active: boolean;
}

/**
 * The last values read, shared by every page. Switching tabs remounts the
 * page; starting from these avoids a blank flash while settings reload.
 */
let lastSettings: Settings | null = null;
let lastHotkey: HotkeyStatus | null = null;

/**
 * Loads settings from the main process and keeps them fresh: captures change
 * some values (e.g. the last used brush), so re-read when the window regains
 * focus.
 */
export function useSettings() {
  const [settings, setSettings] = useState<Settings | null>(lastSettings);
  const [hotkey, setHotkey] = useState<HotkeyStatus | null>(lastHotkey);

  const store = useCallback((next: Settings, nextHotkey: HotkeyStatus) => {
    lastSettings = next;
    lastHotkey = nextHotkey;
    setSettings(next);
    setHotkey(nextHotkey);
  }, []);

  const refresh = useCallback(async () => {
    const [next, nextHotkey] = await Promise.all([
      getSettings(),
      getHotkeyStatus(),
    ]);
    store(next, nextHotkey);
  }, [store]);

  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);

  const apply = useCallback(
    async (change: Promise<Settings>) => {
      const next = await change;
      store(next, await getHotkeyStatus());
    },
    [store]
  );

  return {
    chooseFolder: () => apply(chooseSaveDirectory()),
    hotkey,
    reset: () => apply(resetSettings()),
    settings,
    update: (patch: SettingsPatch) => apply(updateSettings(patch)),
  };
}
