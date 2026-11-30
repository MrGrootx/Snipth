import type {
  BrowserWindow,
  Display,
  NativeImage,
  WebContents,
} from "electron";
import { app, nativeImage, screen } from "electron";
import type {
  CaptureFrame,
  FinishCaptureInput,
  OverlayEvent,
} from "@/shared/capture";
import { deliverToClipboard, deliverToDisk } from "../output/deliver";
import { pinService } from "../output/pin-service";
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

/** Where the time goes between "capture" and the overlay appearing. */
interface Timeline {
  encodeMs: number;
  grabbedAt: number;
  revealed: boolean;
  startedAt: number;
}

const OVERLAY_LOAD_TIMEOUT_MS = 10_000;

/**
 * Owns one capture at a time: grabs every display, covers each with an
 * overlay, and routes the user's final choice (copy / save / pin).
 *
 * Loading an overlay page takes about two seconds, so one hidden, loaded
 * overlay per display is kept ready ("warm"). A capture only sends each one
 * its screenshot and shows it; afterwards the overlays hide and reset
 * instead of being destroyed.
 */
class CaptureService {
  /** Overlays of the running capture, keyed by their webContents id. */
  private overlays = new Map<number, Overlay>();
  /** Loaded, hidden overlays waiting for the next capture, by display id. */
  private readonly warm = new Map<number, BrowserWindow>();
  /** Messages to each overlay window, keyed by webContents id. */
  private readonly mailboxes = new Map<number, Mailbox<OverlayEvent>>();
  /** Screens being grabbed and overlays being prepared. */
  private opening: Promise<void> | null = null;
  private timeline: Timeline | null = null;

  get isBusy() {
    return this.opening !== null || this.overlays.size > 0;
  }

  /** Loads overlays ahead of time and keeps them in step with the displays. */
  prepare() {
    this.prewarm();
    const rewarm = () => this.prewarm();
    screen.on("display-added", rewarm);
    screen.on("display-removed", rewarm);
    screen.on("display-metrics-changed", rewarm);
  }

  /** Starts a capture; ignored while one is already running. */
  start() {
    if (!this.isBusy) {
      this.open();
    }
  }

  /** Long-polled by each overlay window for its next frame or "end". */
  nextEvent(sender: WebContents): Promise<OverlayEvent> {
    const mailbox = this.mailboxes.get(sender.id);
    if (!mailbox) {
      throw new Error("This window is not a capture overlay.");
    }
    return mailbox.next();
  }

  /** Called by an overlay once its screenshot is on screen. */
  reveal(sender: WebContents) {
    const overlay = this.require(sender);
    revealOverlayWindow(overlay.window, overlay.display);
    this.logTimeline();

    // Give keyboard focus to the display the user is looking at.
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
    const image = nativeImage.createFromDataURL(input.image);
    const { x, y } = overlay.display.bounds;
    this.close();

    switch (input.action) {
      case "copy":
        await deliverToClipboard(image);
        break;
      case "save":
        await deliverToDisk(image);
        break;
      case "pin":
        pinService.open(image, {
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

    window.on("closed", () => {
      this.mailboxes.delete(id);
      for (const [displayId, warmWindow] of this.warm) {
        if (warmWindow === window) {
          this.warm.delete(displayId);
        }
      }
      // Closing an overlay mid-capture (e.g. Alt+F4) ends the whole capture.
      if (this.overlays.delete(id)) {
        this.close();
      }
    });
    return window;
  }

  /** Makes sure every display has a loaded overlay waiting, and no others. */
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

  /**
   * Overlays stay hidden until their renderer is ready. If none shows up
   * (e.g. the renderer crashed), end the capture rather than leaving
   * invisible windows that block new captures.
   */
  private watchForStuckOverlays() {
    const ids = [...this.overlays.keys()];
    setTimeout(() => {
      const running = ids.flatMap((id) => this.overlays.get(id) ?? []);
      const anyVisible = running.some(({ window }) => window.isVisible());
      if (running.length > 0 && !anyVisible) {
        console.error("Capture overlay did not load in time; cancelling.");
        this.close();
      }
    }, OVERLAY_LOAD_TIMEOUT_MS);
  }

  /** Ends the capture: overlays hide, reset and go back to the warm pool. */
  private close() {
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
