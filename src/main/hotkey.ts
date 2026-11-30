import { globalShortcut } from "electron";

export interface HotkeyStatus {
  accelerator: string | null;
  active: boolean;
}

/** Registers a global shortcut; `false` if the OS or Electron refuses it. */
function tryRegister(accelerator: string, onPress: () => void) {
  try {
    return globalShortcut.register(accelerator, onPress);
  } catch {
    // Electron throws for strings it cannot parse as an accelerator.
    return false;
  }
}

/** Keeps exactly one global shortcut bound to "start a capture". */
class CaptureHotkey {
  private current: HotkeyStatus = { accelerator: null, active: false };

  /**
   * Binds `accelerator`, replacing the previous binding. Returns `false` when
   * the OS refuses it, e.g. another app already owns the combination.
   */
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
