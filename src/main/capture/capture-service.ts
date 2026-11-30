import type {
  BrowserWindow,
  Display,
  NativeImage,
  WebContents,
} from "electron";
import { app, nativeImage, screen } from "electron";
import type { CaptureFrame, FinishCaptureInput } from "@/shared/capture";
import { deliverToClipboard, deliverToDisk } from "../output/deliver";
import { pinService } from "../output/pin-service";
import { settingsStore } from "../settings-store";
import { createOverlayWindow, revealOverlayWindow } from "./overlay-window";
import { explainMissingScreenAccess, getScreenAccess } from "./screen-access";
import { grabAllDisplays } from "./screen-grabber";

interface Overlay {
  display: Display;
  image: NativeImage;
  window: BrowserWindow;
}

const OVERLAY_LOAD_TIMEOUT_MS = 10_000;

/**
 * Owns one capture at a time: grabs every display, covers each with an
 * overlay, and routes the user's final choice (copy / save / pin).
 */
class CaptureService {
  /** Overlays of the running capture, keyed by their webContents id. */
  private overlays = new Map<number, Overlay>();
  /** A delayed capture waiting to start. */
  private pendingTimer: NodeJS.Timeout | null = null;
  /** Screens being grabbed and overlays being created. */
  private opening: Promise<void> | null = null;

  get isBusy() {
    return (
      this.opening !== null ||
      this.pendingTimer !== null ||
      this.overlays.size > 0
    );
  }

  /** Starts a capture now or after a delay; ignored while one is running. */
  start(delaySeconds = 0) {
    if (this.isBusy) {
      return;
    }
    if (delaySeconds <= 0) {
      this.open();
      return;
    }

    this.pendingTimer = setTimeout(() => {
      this.pendingTimer = null;
      this.open();
    }, delaySeconds * 1000);
  }

  frameFor(sender: WebContents): CaptureFrame {
    const overlay = this.require(sender);
    const settings = settingsStore.get();

    return {
      bounds: { ...overlay.display.bounds, x: 0, y: 0 },
      drawColor: settings.drawColor,
      drawSize: settings.drawSize,
      image: overlay.image.toDataURL(),
      platform: process.platform,
      showMagnifier: settings.showMagnifier,
    };
  }

  /** Called by an overlay once its screenshot is on screen. */
  reveal(sender: WebContents) {
    const overlay = this.require(sender);
    revealOverlayWindow(overlay.window, overlay.display);

    // Give keyboard focus to the display the user is looking at.
    const cursorDisplay = screen.getDisplayNearestPoint(
      screen.getCursorScreenPoint()
    );
    if (overlay.display.id === cursorDisplay.id) {
      if (process.platform === "darwin") {
        app.focus({ steal: true });
      }
      overlay.window.focus();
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
    if (this.pendingTimer) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    this.close();
  }

  private open() {
    this.opening = this.createOverlays()
      .catch((error) => {
        console.error("Capture failed:", error);
        this.close();
      })
      .finally(() => {
        this.opening = null;
      });
  }

  private async createOverlays() {
    if (getScreenAccess() === "denied") {
      await explainMissingScreenAccess();
      return;
    }

    const shots = await grabAllDisplays();
    for (const shot of shots) {
      const window = createOverlayWindow(shot.display);
      const { id } = window.webContents;

      this.overlays.set(id, { ...shot, window });
      // Closing any overlay (e.g. Alt+F4) ends the whole capture.
      window.on("closed", () => {
        if (this.overlays.delete(id)) {
          this.close();
        }
      });
    }
    this.watchForStuckOverlays();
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

  private close() {
    const overlays = [...this.overlays.values()];
    this.overlays = new Map();
    for (const { window } of overlays) {
      if (!window.isDestroyed()) {
        window.destroy();
      }
    }
  }

  private require(sender: WebContents) {
    const overlay = this.overlays.get(sender.id);
    if (!overlay) {
      throw new Error("This window is not part of the running capture.");
    }
    return overlay;
  }
}

export const captureService = new CaptureService();
