import path from "node:path";
import { pathToFileURL } from "node:url";
import { net, protocol } from "electron";
import { GALLERY_SCHEME, galleryNameSchema } from "@/shared/gallery";
import {
  CAPTURE_FILE_PATTERN,
  captureDirectory,
} from "../capture/native-capture";
import { galleryIndex, resolveScreenshot } from "./gallery-index";

const IMMUTABLE = "public, max-age=31536000, immutable";


export function registerGalleryScheme() {
  protocol.registerSchemesAsPrivileged([
    {
      privileges: {
        corsEnabled: true,
        secure: true,
        standard: true,
        stream: true,
        supportFetchAPI: true,
      },
      scheme: GALLERY_SCHEME,
    },
  ]);
}


export function handleGalleryProtocol() {
  protocol.handle(GALLERY_SCHEME, async (request) => {
    const url = new URL(request.url);
    if (url.hostname === "capture") {
      return serveCapture(url);
    }
    const parsed = galleryNameSchema.safeParse(
      decodeURIComponent(url.pathname.slice(1))
    );
    const isThumbnail = url.hostname === "thumb";
    if (!(parsed.success && (isThumbnail || url.hostname === "image"))) {
      return new Response("Bad request", { status: 400 });
    }

    try {
      const file = isThumbnail
        ? await galleryIndex.thumbnailFor(parsed.data, request.signal)
        : resolveScreenshot(parsed.data);
      const response = await net.fetch(pathToFileURL(file).toString());
      const headers = new Headers(response.headers);
      headers.set("cache-control", IMMUTABLE);
      return new Response(response.body, { headers, status: response.status });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  });
}


async function serveCapture(url: URL) {
  const name = decodeURIComponent(url.pathname.slice(1));
  if (!CAPTURE_FILE_PATTERN.test(name)) {
    return new Response("Bad request", { status: 400 });
  }
  try {
    const response = await net.fetch(
      pathToFileURL(path.join(captureDirectory(), name)).toString()
    );
    const headers = new Headers(response.headers);
    headers.set("access-control-allow-origin", "*");
    headers.set("cache-control", "no-store");
    headers.set("content-type", "image/bmp");
    return new Response(response.body, { headers, status: response.status });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
