import { ipc } from "@/ipc/manager";
import type { SettingsPatch } from "@/shared/settings";

export function getSettings() {
  return ipc.client.settings.get();
}

export function updateSettings(patch: SettingsPatch) {
  return ipc.client.settings.update(patch);
}

export function resetSettings() {
  return ipc.client.settings.reset();
}

export function getShortcutsStatus() {
  return ipc.client.shortcuts.status();
}

export function testSnipShortcut(timeoutMs = 10_000) {
  return ipc.client.shortcuts.test({ timeoutMs });
}

export function chooseSaveDirectory() {
  return ipc.client.settings.chooseSaveDirectory();
}

export function openSaveDirectory() {
  return ipc.client.settings.openSaveDirectory();
}
