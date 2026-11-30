import type {
  BrowserWindow,
  Display,
  NativeImage,
  WebContents,
} from "electron";
import { app, screen } from "electron";
import type {
  CaptureFrame,
  FinishCaptureInput,
  OverlayEvent,
} from "@/shared/capture";
import { deliverToClipboard, deliverToDisk } from "../output/deliver";
import { pinService } from "../output/pin-service";
import { Screenshot } from "../output/screenshot";
import { settingsStore } from "../settings-store";
import { snipShortcut } from "../shortcuts/snip-shortcut";
import { Mailbox } from "./mailbox";
import { createOverlayWindow, revealOverlayWindow } from "./overlay-window";
import { explainMissingScreenAccess, getScreenAccess } from "./screen-access";
import { grabAllDisplays } from "./screen-grabber";

interface Overlay {
  display: Display;
  image: NativeImage;
  window: BrowserWindow;
}

interface Timeline {
  encodeMs: number;
  grabbedAt: number;
  revealed: boolean;
  startedAt: number;
}

const OVERLAY_LOAD_TIMEOUT_MS = 10_000;


class CaptureService {
  private overlays = new Map<number, Overlay>();
  private readonly warm = new Map<number, BrowserWindow>();
  private readonly mailboxes = new Map<number, Mailbox<OverlayEvent>>();
  private opening: Promise<void> | null = null;
  private timeline: Timeline | null = null;
  private stuckTimer: NodeJS.Timeout | null = null;

  get isBusy() {
    return this.opening !== null || this.overlays.size > 0;
  }

  prepare() {
    this.prewarm();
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
    const shots = await grabAllDisplays();
    this.timeline = {
      encodeMs: 0,
      grabbedAt: performance.now(),
      revealed: false,
      startedAt,
    };

    for (const shot of shots) {
      const window = this.takeWarmOverlay(shot.display);
      this.overlays.set(window.webContents.id, { ...shot, window });
      this.mailboxes
        .get(window.webContents.id)
        ?.push({ frame: this.frameFor(shot), type: "frame" });
    }
    this.watchForStuckOverlays();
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

  private frameFor({
    display,
    image,
  }: Pick<Overlay, "display" | "image">): CaptureFrame {
    const settings = settingsStore.get();
    const encodeStart = performance.now();
    const dataUrl = image.toDataURL();
    if (this.timeline) {
      this.timeline.encodeMs += performance.now() - encodeStart;
    }

    return {
      bounds: { ...display.bounds, x: 0, y: 0 },
      drawColor: settings.drawColor,
      drawSize: settings.drawSize,
      image: dataUrl,
      platform: process.platform,
      showMagnifier: settings.showMagnifier,
    };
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
