import type { NativeImage, WebContents } from "electron";
import { BrowserWindow, Menu } from "electron";
import { VIEWS } from "@/shared/capture";
import type { Point, Rect, Size } from "@/shared/geometry";
import { clamp } from "@/shared/geometry";
import { loadView, secureWebPreferences } from "../renderer-url";
import { deliverToClipboard, deliverToDisk } from "./deliver";

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 5;
const ZOOM_STEP = 1.1;
const OPACITY_LEVELS = [1, 0.8, 0.6, 0.4] as const;

interface Pin {
  baseSize: Size;
  image: NativeImage;
  window: BrowserWindow;
  zoom: number;
}

/**
 * Pins are small always-on-top windows that keep a capture floating over
 * other apps, e.g. to use it as a reference while working.
 */
class PinService {
  private readonly pins = new Map<number, Pin>();

  open(image: NativeImage, screenRect: Rect) {
    const baseSize = {
      height: Math.max(1, Math.round(screenRect.height)),
      width: Math.max(1, Math.round(screenRect.width)),
    };
    const window = new BrowserWindow({
      ...baseSize,
      alwaysOnTop: true,
      backgroundColor: "#00000000",
      frame: false,
      fullscreenable: false,
      hasShadow: true,
      maximizable: false,
      minimizable: false,
      resizable: false,
      show: false,
      skipTaskbar: true,
      title: "Sniply pin",
      webPreferences: secureWebPreferences(),
      x: Math.round(screenRect.x),
      y: Math.round(screenRect.y),
    });
    window.setAlwaysOnTop(true, "floating");

    const { id } = window.webContents;
    this.pins.set(id, { baseSize, image, window, zoom: 1 });
    window.once("ready-to-show", () => window.show());
    window.on("closed", () => this.pins.delete(id));
    loadView(window, VIEWS.pin);
  }

  imageFor(sender: WebContents) {
    return this.require(sender).image.toDataURL();
  }

  moveTo(sender: WebContents, position: Point) {
    this.require(sender).window.setPosition(
      Math.round(position.x),
      Math.round(position.y)
    );
  }

  /** Zooms in (`steps > 0`) or out, keeping the pin's top-left corner fixed. */
  zoom(sender: WebContents, steps: number) {
    const pin = this.require(sender);
    pin.zoom = clamp(pin.zoom * ZOOM_STEP ** steps, MIN_ZOOM, MAX_ZOOM);
    applyZoom(pin);
  }

  resetZoom(sender: WebContents) {
    const pin = this.require(sender);
    pin.zoom = 1;
    applyZoom(pin);
  }

  close(sender: WebContents) {
    this.require(sender).window.close();
  }

  closeAll() {
    for (const pin of this.pins.values()) {
      pin.window.close();
    }
  }

  get count() {
    return this.pins.size;
  }

  showMenu(sender: WebContents) {
    const pin = this.require(sender);
    const opacity = pin.window.getOpacity();

    Menu.buildFromTemplate([
      { click: () => deliverToClipboard(pin.image), label: "Copy" },
      { click: () => deliverToDisk(pin.image), label: "Save" },
      { type: "separator" },
      {
        click: () => this.resetZoom(sender),
        enabled: pin.zoom !== 1,
        label: `Reset zoom (${Math.round(pin.zoom * 100)}%)`,
      },
      {
        label: "Opacity",
        submenu: OPACITY_LEVELS.map((level) => ({
          checked: Math.abs(opacity - level) < 0.01,
          click: () => pin.window.setOpacity(level),
          label: `${level * 100}%`,
          type: "radio" as const,
        })),
      },
      { type: "separator" },
      { click: () => pin.window.close(), label: "Close pin" },
    ]).popup({ window: pin.window });
  }

  private require(sender: WebContents) {
    const pin = this.pins.get(sender.id);
    if (!pin) {
      throw new Error("This window is not a pin.");
    }
    return pin;
  }
}

/** Resizes a pin to its zoom level, keeping its top-left corner fixed. */
function applyZoom(pin: Pin) {
  const [x, y] = pin.window.getPosition();
  pin.window.setBounds({
    height: Math.max(16, Math.round(pin.baseSize.height * pin.zoom)),
    width: Math.max(16, Math.round(pin.baseSize.width * pin.zoom)),
    x,
    y,
  });
}

export const pinService = new PinService();
