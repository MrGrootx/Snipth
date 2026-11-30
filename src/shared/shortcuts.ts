export type SnipShortcutState =
  | "off"
  | "starting"
  | "active"
  | "unsupported"
  | "failed";

export interface SnipShortcutStatus {
  detail?: string;
  state: SnipShortcutState;
}

export interface HotkeyStatus {
  accelerator: string | null;
  active: boolean;
}

export interface ShortcutsStatus {
  hotkey: HotkeyStatus;
  snip: SnipShortcutStatus;
}
