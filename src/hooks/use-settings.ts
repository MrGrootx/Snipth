import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  chooseSaveDirectory,
  getSettings,
  getShortcutsStatus,
  resetSettings,
  updateSettings,
} from "@/actions/settings";
import type { Settings, SettingsPatch } from "@/shared/settings";
import { queryKeys } from "@/utils/query-client";

const STARTING_POLL_MS = 400;

export function useSettings() {
  const client = useQueryClient();

  const settings = useQuery({
    queryFn: getSettings,
    queryKey: queryKeys.settings,
  });

  const shortcuts = useQuery({
    queryFn: getShortcutsStatus,
    queryKey: queryKeys.shortcuts,
    refetchInterval: (query) =>
      query.state.data?.snip.state === "starting" ? STARTING_POLL_MS : false,
  });

  const change = useMutation({
    mutationFn: (run: () => Promise<Settings>) => run(),
    onSuccess: (next) => {
      const previous = client.getQueryData<Settings>(queryKeys.settings);
      client.setQueryData(queryKeys.settings, next);
      client.invalidateQueries({ queryKey: queryKeys.shortcuts });
      if (previous?.saveDirectory !== next.saveDirectory) {
        client.invalidateQueries({ queryKey: queryKeys.gallery });
      }
    },
  });

  return {
    chooseFolder: () => change.mutateAsync(chooseSaveDirectory),
    hotkey: shortcuts.data?.hotkey ?? null,
    reset: () => change.mutateAsync(resetSettings),
    settings: settings.data ?? null,
    snip: shortcuts.data?.snip ?? null,
    update: (patch: SettingsPatch) =>
      change.mutateAsync(() => updateSettings(patch)),
  };
}
