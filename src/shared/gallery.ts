import { z } from "zod";
import { APP } from "./app-config";

/** One screenshot in the save folder. Kept small: there can be many thousands. */
export interface GalleryItem {
  /** Pixel height (0 when unknown). */
  h: number;
  /** Last modified time, in ms since the epoch. */
  m: number;
  /** File name inside the save folder; doubles as the item's id. */
  name: string;
  /** File size in bytes. */
  s: number;
  /** Pixel width (0 when unknown). */
  w: number;
}

export interface GalleryListing {
  directory: string;
  items: GalleryItem[];
}

/** URL scheme for screenshots, thumbnails and captures, e.g. snipth://thumb/… */
export const GALLERY_SCHEME = APP.slug;

const PATH_SEPARATOR = /[\\/]/u;

/** File names only; anything with a path separator is rejected. */
export const galleryNameSchema = z
  .string()
  .min(1)
  .refine(
    (name) => !PATH_SEPARATOR.test(name) && name !== "." && name !== "..",
    { message: "Not a plain file name." }
  );

export const galleryNamesSchema = z.object({
  names: z.array(galleryNameSchema).min(1).max(100_000),
});

/**
 * A small, cached preview. `version` (the file's mtime) busts the browser
 * cache when a file with the same name is replaced.
 */
export function thumbnailUrl(item: Pick<GalleryItem, "m" | "name">) {
  return `${GALLERY_SCHEME}://thumb/${encodeURIComponent(item.name)}?v=${item.m}`;
}

/** The full-resolution image. */
export function imageUrl(item: Pick<GalleryItem, "m" | "name">) {
  return `${GALLERY_SCHEME}://image/${encodeURIComponent(item.name)}?v=${item.m}`;
}
