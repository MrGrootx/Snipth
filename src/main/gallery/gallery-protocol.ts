import { pathToFileURL } from "node:url";
import { net, protocol } from "electron";
import { GALLERY_SCHEME, galleryNameSchema } from "@/shared/gallery";
import { galleryIndex, resolveScreenshot } from "./gallery-index";

/** Thumbnails and images are addressed by name + mtime, so they never go stale. */
const IMMUTABLE = "public, max-age=31536000, immutable";

/**
 * Must run before the app is ready. A "standard, secure" scheme behaves like
 * https for the renderer: it can be used in <img>, cached and fetched.
 */
export function registerGalleryScheme() {
  protocol.registerSchemesAsPrivileged([
    {
      privileges: {
        secure: true,
        standard: true,
        stream: true,
        supportFetchAPI: true,
      },
      scheme: GALLERY_SCHEME,
    },
  ]);
}

/**
 * Serves `sniply://thumb/<name>` and `sniply://image/<name>`. Only plain file
 * names inside the screenshots folder are accepted, so a page can never use
 * this to read other files.
 */
export function handleGalleryProtocol() {
  protocol.handle(GALLERY_SCHEME, async (request) => {
    const url = new URL(request.url);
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
