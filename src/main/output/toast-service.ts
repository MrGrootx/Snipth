import type { WebContents } from "electron";
import { BrowserWindow, screen, shell } from "electron";
import { APP } from "@/shared/app-config";
import { VIEWS } from "@/shared/capture";
import type { ToastMessage } from "@/shared/toast";
import { Mailbox } from "../capture/mailbox";
import { loadView, secureWebPreferences } from "../renderer-url";

const WIDTH = 420;
const HEIGHT = 140;
const BOTTOM_GAP = 12;
const SAFETY_HIDE_MS = 15_000;
/** "Show in folder" works for this many recent saves. */
const REVEAL_HISTORY = 20;

class ToastService {
  private window: BrowserWindow | null = null;
  private mailbox = new Mailbox<ToastMessage>();
  private readonly revealPaths = new Map<number, string>();
  private lastId = 0;
  private safetyTimer: NodeJS.Timeout | null = null;

  prepare() {
    this.ensureWindow();
  }

  show(toast: Omit<ToastMessage, "id" | "revealable">, revealPath?: string) {
    this.lastId += 1;
    const id = this.lastId;
    if (revealPath) {
      this.revealPaths.set(id, revealPath);
      this.revealPaths.delete(id - REVEAL_HISTORY);
    }

    const window = this.ensureWindow();
    const { workArea } = screen.getDisplayNearestPoint(
      screen.getCursorScreenPoint()
    );
    window.setBounds({
      height: HEIGHT,
      width: WIDTH,
      x: Math.round(workArea.x + (workArea.width - WIDTH) / 2),
      y: Math.round(workArea.y + workArea.height - HEIGHT - BOTTOM_GAP),
    });
    window.showInactive();
    this.mailbox.push({ ...toast, id, revealable: Boolean(revealPath) });

    if (this.safetyTimer) {
      clearTimeout(this.safetyTimer);
    }
    this.safetyTimer = setTimeout(() => this.hide(), SAFETY_HIDE_MS);
  }

  next(sender: WebContents) {
    if (sender !== this.window?.webContents) {
      throw new Error("Only the toast window receives toasts.");
    }
    return this.mailbox.next();
  }

  done(lastShownId: number) {
    if (lastShownId >= this.lastId) {
      this.hide();
    }
  }

  private hide() {
    if (this.safetyTimer) {
      clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
    }
    this.window?.hide();
  }

  reveal(id: number) {
    const filePath = this.revealPaths.get(id);
    if (filePath) {
      shell.showItemInFolder(filePath);
    }
  }

  private ensureWindow() {
    if (this.window && !this.window.isDestroyed()) {
      return this.window;
    }
    const window = new BrowserWindow({
      alwaysOnTop: true,
      backgroundColor: "#00000000",
      focusable: false,
      frame: false,
      fullscreenable: false,
      hasShadow: false,
      height: HEIGHT,
      maximizable: false,
      minimizable: false,
      movable: false,
      resizable: false,
      show: false,
      skipTaskbar: true,
      title: APP.name,
      transparent: true,
      webPreferences: secureWebPreferences(),
      width: WIDTH,
    });
    window.setAlwaysOnTop(true, "screen-saver");
    window.webContents.on("render-process-gone", () => window.destroy());
    window.on("closed", () => {
      this.window = null;
      this.mailbox = new Mailbox();
    });
    loadView(window, VIEWS.toast);
    this.window = window;
    return window;
  }
}

export const toastService = new ToastService();
