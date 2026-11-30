import type { DesktopCapturerSource, Display, NativeImage } from "electron";
import { desktopCapturer, screen } from "electron";

export interface DisplayShot {
  display: Display;
  image: NativeImage;
}

/**
 * Takes one full-resolution screenshot per connected display.
 *
 * `desktopCapturer` returns a "thumbnail" per screen, scaled to the requested
 * `thumbnailSize`. Requesting each display's exact physical pixel size turns
 * that thumbnail into a pixel-perfect capture. Displays that share a size
 * share one request, so the common single- or twin-monitor setups need only
 * one round trip.
 */
export async function grabAllDisplays(): Promise<DisplayShot[]> {
  const displays = screen.getAllDisplays();
  const sizes = new Map<string, Electron.Size>();
  for (const display of displays) {
    const size = physicalSize(display);
    sizes.set(sizeKey(size), size);
  }

  const sourcesBySize = new Map<string, DesktopCapturerSource[]>();
  await Promise.all(
    [...sizes].map(async ([key, thumbnailSize]) => {
      const sources = await desktopCapturer.getSources({
        thumbnailSize,
        types: ["screen"],
      });
      sourcesBySize.set(key, sources);
    })
  );

  return displays.flatMap((display, index) => {
    const sources = sourcesBySize.get(sizeKey(physicalSize(display))) ?? [];
    // `display_id` links a source to its display. Some Windows setups leave
    // it empty, in which case both lists share the same order.
    const source =
      sources.find((item) => item.display_id === String(display.id)) ??
      sources[index];
    if (!source || source.thumbnail.isEmpty()) {
      return [];
    }

    return [{ display, image: source.thumbnail }];
  });
}

function physicalSize(display: Display): Electron.Size {
  return {
    height: Math.round(display.size.height * display.scaleFactor),
    width: Math.round(display.size.width * display.scaleFactor),
  };
}

function sizeKey(size: Electron.Size) {
  return `${size.width}x${size.height}`;
}
