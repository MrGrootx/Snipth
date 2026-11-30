import type { DesktopCapturerSource, Display, NativeImage } from "electron";
import { desktopCapturer, screen } from "electron";

export interface DisplayShot {
  display: Display;
  image: NativeImage;
}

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
