import { globalShortcut } from "electron";
import type { HotkeyStatus } from "@/shared/shortcuts";

function tryRegister(accelerator: string, onPress: () => void) {
  try {
    return globalShortcut.register(accelerator, onPress);
  } catch {
    return false;
  }
}

class CaptureHotkey {
  private current: HotkeyStatus = { accelerator: null, active: false };

  bind(accelerator: string, onPress: () => void) {
    this.unbind();
    const active = tryRegister(accelerator, onPress);
    this.current = { accelerator, active };
    return active;
  }

  unbind() {
    const { accelerator, active } = this.current;
    if (accelerator && active) {
      globalShortcut.unregister(accelerator);
    }
    this.current = { accelerator, active: false };
  }

  get status(): HotkeyStatus {
    return this.current;
  }
}

export const captureHotkey = new CaptureHotkey();
