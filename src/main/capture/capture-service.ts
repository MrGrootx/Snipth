import { rm } from "node:fs/promises";
import path from "node:path";
import type { BrowserWindow, Display, WebContents } from "electron";
import { app, screen } from "electron";
import type {
  CaptureFrame,
  FinishCaptureInput,
  OverlayEvent,
} from "@/shared/capture";
import { GALLERY_SCHEME } from "@/shared/gallery";
import { deliverToClipboard, deliverToDisk } from "../output/deliver";
import { pinService } from "../output/pin-service";
import { Screenshot } from "../output/screenshot";
import { settingsStore } from "../settings-store";
import { snipShortcut } from "../shortcuts/snip-shortcut";
import { Mailbox } from "./mailbox";
import {
  canCaptureNatively,
  captureDirectory,
  nativeCapture,
} from "./native-capture";
import { createOverlayWindow, revealOverlayWindow } from "./overlay-window";
import { explainMissingScreenAccess, getScreenAccess } from "./screen-access";
import { grabAllDisplays } from "./screen-grabber";

interface Overlay {
  display: Display;
  window: BrowserWindow;
}

interface Timeline {
  encodeMs: number;
  grabbedAt: number;
  revealed: boolean;
  startedAt: number;
}

const OVERLAY_LOAD_TIMEOUT_MS = 10_000;

/** What an overlay needs to show a captured screen. */
function frameFor(display: Display, image: string): CaptureFrame {
  const settings = settingsStore.get();
  return {
    bounds: { ...display.bounds, x: 0, y: 0 },
    drawColor: settings.drawColor,
    drawSize: settings.drawSize,
    image,
    platform: process.platform,
    showMagnifier: settings.showMagnifier,
  };
}

class CaptureService {
  private overlays = new Map<number, Overlay>();
  private readonly warm = new Map<number, BrowserWindow>();
  private readonly mailboxes = new Map<number, Mailbox<OverlayEvent>>();
  private opening: Promise<void> | null = null;
  private timeline: Timeline | null = null;
  private stuckTimer: NodeJS.Timeout | null = null;
  /** Bumped when a capture ends, so a capture still being grabbed stops. */
  private generation = 0;
  /** BMP files of the running capture, deleted when it ends. */
  private captureFiles: string[] = [];

  get isBusy() {
    return this.opening !== null || this.overlays.size > 0;
  }

  prepare() {
    this.prewarm();
    nativeCapture
      .prepare()
      .catch((error) =>
        console.warn("[capture] fast capture unavailable:", error)
      );
    const rewarm = () => this.prewarm();
    screen.on("display-added", rewarm);
    screen.on("display-removed", rewarm);
    screen.on("display-metrics-changed", rewarm);
  }
  start() {
    if (!this.isBusy) {
      this.open();
    }
  }

  nextEvent(sender: WebContents): Promise<OverlayEvent> {
    const mailbox = this.mailboxes.get(sender.id);
    if (!mailbox) {
      throw new Error("This window is not a capture overlay.");
    }
    return mailbox.next();
  }

  reveal(sender: WebContents) {
    const overlay = this.require(sender);
    revealOverlayWindow(overlay.window, overlay.display);
    this.logTimeline();

    const cursorDisplay = screen.getDisplayNearestPoint(
      screen.getCursorScreenPoint()
    );
    if (overlay.display.id === cursorDisplay.id) {
      if (process.platform === "darwin") {
        app.focus({ steal: true });
      }
      overlay.window.focus();
      snipShortcut.focusWindow(overlay.window);
    }
  }

  async finish(sender: WebContents, input: FinishCaptureInput) {
    const overlay = this.require(sender);
    const shot = Screenshot.fromPngDataUrl(input.image);
    const { x, y } = overlay.display.bounds;
    this.close();

    switch (input.action) {
      case "copy":
        await deliverToClipboard(shot);
        break;
      case "save":
        await deliverToDisk(shot);
        break;
      case "pin":
        pinService.open(shot, {
          ...input.selection,
          x: x + input.selection.x,
          y: y + input.selection.y,
        });
        break;
      default:
        break;
    }
  }

  cancel() {
    this.close();
  }

  private open() {
    this.opening = this.showOverlays()
      .catch((error) => {
        console.error("Capture failed:", error);
        this.close();
      })
      .finally(() => {
        this.opening = null;
      });
  }

  private async showOverlays() {
    if (getScreenAccess() === "denied") {
      await explainMissingScreenAccess();
      return;
    }

    const startedAt = performance.now();
    this.timeline = {
      encodeMs: 0,
      grabbedAt: startedAt,
      revealed: false,
      startedAt,
    };

    if (canCaptureNatively()) {
      try {
        await this.showNative();
        return;
      } catch (error) {
        // Nothing was shown yet; fall back to Electron's capture.
        console.warn("[capture] fast capture failed, falling back:", error);
      }
    }
    await this.showWithDesktopCapturer();
  }

  /**
   * Fast path (Windows): the screen under the cursor is grabbed and shown
   * first, then the others, each in ~25 ms and without any PNG encoding.
   */
  private async showNative() {
    const { generation } = this;
    const cursor = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());

    // A failure here throws, and the caller falls back to Electron.
    await this.grabAndShow(cursor, generation);
    if (this.timeline) {
      this.timeline.grabbedAt = performance.now();
    }
    this.watchForStuckOverlays();

    const others = screen
      .getAllDisplays()
      .filter((display) => display.id !== cursor.id);
    await Promise.all(
      others.map((display) =>
        this.grabAndShow(display, generation).catch((error) =>
          console.warn(`[capture] skipped display ${display.id}:`, error)
        )
      )
    );
  }

  /** Grabs one display with the helper and shows it in its overlay. */
  private async grabAndShow(display: Display, generation: number) {
    const name = `${generation}-${display.id}.bmp`;
    const file = path.join(captureDirectory(), name);
    // Windows works in physical pixels; Electron's bounds are scaled.
    await nativeCapture.grab(
      screen.dipToScreenRect(null, display.bounds),
      file
    );
    if (generation !== this.generation) {
      // The capture ended while this display was being grabbed.
      await rm(file, { force: true });
      return;
    }
    this.captureFiles.push(file);
    this.showOverlay(display, `${GALLERY_SCHEME}://capture/${name}`);
  }

  /** Fallback (macOS, or if the helper fails): every screen at once. */
  private async showWithDesktopCapturer() {
    const shots = await grabAllDisplays();
    if (this.timeline) {
      this.timeline.grabbedAt = performance.now();
    }
    for (const shot of shots) {
      const encodeStart = performance.now();
      const dataUrl = shot.image.toDataURL();
      if (this.timeline) {
        this.timeline.encodeMs += performance.now() - encodeStart;
      }
      this.showOverlay(shot.display, dataUrl);
    }
    this.watchForStuckOverlays();
  }

  /** Hands `image` (a URL) to the display's overlay, which reveals itself. */
  private showOverlay(display: Display, image: string) {
    const window = this.takeWarmOverlay(display);
    this.overlays.set(window.webContents.id, { display, window });
    this.mailboxes
      .get(window.webContents.id)
      ?.push({ frame: frameFor(display, image), type: "frame" });
  }

  /** A loaded overlay for `display`, or a fresh one if none is ready. */
  private takeWarmOverlay(display: Display) {
    const window = this.warm.get(display.id);
    this.warm.delete(display.id);
    return window && !window.isDestroyed()
      ? window
      : this.createOverlay(display);
  }

  private createOverlay(display: Display) {
    const window = createOverlayWindow(display);
    const { id } = window.webContents;
    this.mailboxes.set(id, new Mailbox());

    window.webContents.on("render-process-gone", () => {
      window.destroy();
      setImmediate(() => this.prewarm());
    });

    window.on("closed", () => {
      this.mailboxes.delete(id);
      for (const [displayId, warmWindow] of this.warm) {
        if (warmWindow === window) {
          this.warm.delete(displayId);
        }
      }
      if (this.overlays.delete(id)) {
        this.close();
      }
    });
    return window;
  }

  private prewarm() {
    if (this.isBusy) {
      return;
    }
    const displays = screen.getAllDisplays();
    const present = new Set(displays.map((display) => display.id));

    for (const [displayId, window] of this.warm) {
      if (!present.has(displayId) || window.isDestroyed()) {
        this.warm.delete(displayId);
        if (!window.isDestroyed()) {
          window.destroy();
        }
      }
    }
    for (const display of displays) {
      if (!this.warm.has(display.id)) {
        this.warm.set(display.id, this.createOverlay(display));
      }
    }
  }

  private watchForStuckOverlays() {
    const ids = [...this.overlays.keys()];
    if (this.stuckTimer) {
      clearTimeout(this.stuckTimer);
    }
    this.stuckTimer = setTimeout(() => {
      this.stuckTimer = null;
      const running = ids.flatMap((id) => this.overlays.get(id) ?? []);
      const anyVisible = running.some(({ window }) => window.isVisible());
      if (running.length > 0 && !anyVisible) {
        console.error("Capture overlay did not load in time; cancelling.");
        this.close();
      }
    }, OVERLAY_LOAD_TIMEOUT_MS);
  }

  private close() {
    if (this.stuckTimer) {
      clearTimeout(this.stuckTimer);
      this.stuckTimer = null;
    }
    const overlays = [...this.overlays.values()];
    this.overlays = new Map();
    this.timeline = null;
    this.generation += 1;
    const files = this.captureFiles;
    this.captureFiles = [];
    for (const file of files) {
      rm(file, { force: true }).catch(() => undefined);
    }

    for (const { display, window } of overlays) {
      if (window.isDestroyed()) {
        continue;
      }
      window.hide();
      this.mailboxes.get(window.webContents.id)?.push({ type: "end" });
      if (this.warm.has(display.id)) {
        window.destroy();
      } else {
        this.warm.set(display.id, window);
      }
    }
    this.prewarm();
  }

  private require(sender: WebContents) {
    const overlay = this.overlays.get(sender.id);
    if (!overlay) {
      throw new Error("This window is not part of the running capture.");
    }
    return overlay;
  }

  private logTimeline() {
    const { timeline } = this;
    if (!timeline || timeline.revealed) {
      return;
    }
    timeline.revealed = true;
    const total = performance.now() - timeline.startedAt;
    const grab = timeline.grabbedAt - timeline.startedAt;
    console.info(
      `[capture] shown after ${Math.round(total)} ms (grab ${Math.round(grab)}, encode ${Math.round(timeline.encodeMs)}, deliver+render ${Math.round(total - grab - timeline.encodeMs)})`
    );
  }
}

export const captureService = new CaptureService();
