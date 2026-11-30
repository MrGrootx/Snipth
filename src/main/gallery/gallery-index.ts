import { createHash } from "node:crypto";
import type { Dirent } from "node:fs";
import { existsSync } from "node:fs";
import {
  mkdir,
  open,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { app, nativeImage, shell } from "electron";
import type { GalleryItem, GalleryListing } from "@/shared/gallery";
import { galleryNameSchema } from "@/shared/gallery";
import { settingsStore } from "../settings-store";
import { createLimiter, mapLimit } from "../utils/concurrency";
import { IMAGE_HEADER_BYTES, readImageSize } from "./image-size";

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
/** Thumbnails fit inside this box; wide enough for the largest grid column on HiDPI. */
const THUMBNAIL_BOX = { height: 1200, width: 600 };
const THUMBNAIL_QUALITY = 80;
const SCAN_CONCURRENCY = 32;
const PERSIST_DELAY_MS = 2000;
const TRASH_CONCURRENCY = 8;
const QUICK_HEADER_BYTES = 512;

function saveDirectory() {
  return settingsStore.get().saveDirectory;
}

function indexFile() {
  return path.join(app.getPath("userData"), "gallery-index.json");
}

function thumbnailDir() {
  return path.join(app.getPath("userData"), "thumbnails");
}

/** The absolute path of a screenshot, refusing anything outside the folder. */
export function resolveScreenshot(name: string) {
  return path.join(saveDirectory(), galleryNameSchema.parse(name));
}

type SizeIndexRow = [file: string, m: number, s: number, w: number, h: number];

async function readSizeIndex() {
  try {
    const rows = JSON.parse(
      await readFile(indexFile(), "utf8")
    ) as SizeIndexRow[];
    return new Map(rows.map(([file, m, s, w, h]) => [file, { h, m, s, w }]));
  } catch {
    // No index yet (or an unreadable one): sizes are re-read from headers.
    return new Map<string, CachedSize>();
  }
}

interface CachedSize {
  h: number;
  m: number;
  s: number;
  w: number;
}

/**
 * Knows every screenshot in the save folder. Image sizes are read from file
 * headers once and cached on disk, so re-listing tens of thousands of files
 * costs one `stat` each. Thumbnails are generated lazily and cached too.
 */
class GalleryIndex {
  private sizes = new Map<string, CachedSize>();
  private sizesLoading: Promise<void> | null = null;
  private persistTimer: NodeJS.Timeout | null = null;
  /** Thumbnail generation is CPU heavy; a few at a time keeps the UI smooth. */
  private readonly thumbnailQueue = createLimiter(4);
  private readonly pendingThumbnails = new Map<string, Promise<string>>();

  async list(): Promise<GalleryListing> {
    const directory = saveDirectory();
    await this.loadSizes();

    let entries: Dirent[];
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch {
      // The folder appears with the first saved screenshot.
      return { directory, items: [] };
    }

    const files = entries.filter(
      (entry) =>
        entry.isFile() &&
        IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())
    );
    const items = await mapLimit(files, SCAN_CONCURRENCY, (entry) =>
      this.describe(directory, entry.name).catch(() => null)
    );

    this.schedulePersist();
    return {
      directory,
      items: items
        .filter((item): item is GalleryItem => item !== null)
        .sort((a, b) => b.m - a.m),
    };
  }

  /** Moves screenshots to the Recycle Bin / Trash, so a mistake can be undone. */
  async trash(names: readonly string[]) {
    const results = await mapLimit(names, TRASH_CONCURRENCY, async (name) => {
      const file = resolveScreenshot(name);
      try {
        await shell.trashItem(file);
        await this.forget(file);
        return null;
      } catch {
        return name;
      }
    });
    const failed = results.filter((name): name is string => name !== null);
    this.schedulePersist();
    return { deleted: names.length - failed.length, failed };
  }

  /**
   * Returns the path of a cached thumbnail, creating it if needed. Requests
   * cancelled while still queued (the tile scrolled away) are skipped.
   */
  async thumbnailFor(name: string, signal?: AbortSignal): Promise<string> {
    const file = resolveScreenshot(name);
    const info = await stat(file);
    const target = path.join(
      thumbnailDir(),
      `${hash(`${file}|${info.mtimeMs}|${info.size}`)}.jpg`
    );
    if (existsSync(target)) {
      return target;
    }

    // Several tiles can ask for the same thumbnail; build it once.
    const pending = this.pendingThumbnails.get(target);
    if (pending) {
      return pending;
    }

    const job = this.thumbnailQueue(async () => {
      signal?.throwIfAborted();
      await mkdir(thumbnailDir(), { recursive: true });
      const thumbnail = await createThumbnail(file);
      await writeFile(target, thumbnail.toJPEG(THUMBNAIL_QUALITY));
      return target;
    }).finally(() => this.pendingThumbnails.delete(target));

    this.pendingThumbnails.set(target, job);
    return job;
  }

  private async describe(
    directory: string,
    name: string
  ): Promise<GalleryItem> {
    const file = path.join(directory, name);
    const info = await stat(file);
    const cached = this.sizes.get(file);
    const fresh = cached && cached.m === info.mtimeMs && cached.s === info.size;
    const size = fresh ? cached : await readSizeFromFile(file);

    this.sizes.set(file, { ...size, m: info.mtimeMs, s: info.size });
    return { ...size, m: info.mtimeMs, name, s: info.size };
  }

  private async forget(file: string) {
    const info = this.sizes.get(file);
    this.sizes.delete(file);
    if (info) {
      const thumbnail = path.join(
        thumbnailDir(),
        `${hash(`${file}|${info.m}|${info.s}`)}.jpg`
      );
      await rm(thumbnail, { force: true });
    }
  }

  /** Reads the on-disk size index once, on first use. */
  private loadSizes() {
    this.sizesLoading ??= readSizeIndex().then((sizes) => {
      this.sizes = sizes;
    });
    return this.sizesLoading;
  }

  private schedulePersist() {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
    }
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      const rows = [...this.sizes].map(([file, { m, s, w, h }]) => [
        file,
        m,
        s,
        w,
        h,
      ]);
      writeFile(indexFile(), JSON.stringify(rows)).catch((error) =>
        console.error("Could not save the gallery index:", error)
      );
    }, PERSIST_DELAY_MS);
  }
}

function hash(value: string) {
  return createHash("sha1").update(value).digest("hex");
}

/** Reads width/height from the first bytes of the file (0×0 if unknown). */
async function readSizeFromFile(file: string) {
  const handle = await open(file, "r");
  try {
    const readHeader = async (length: number) => {
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await handle.read(buffer, 0, length, 0);
      return readImageSize(buffer.subarray(0, bytesRead));
    };
    // PNG and WebP keep their size in the first few bytes; only JPEGs with
    // large metadata blocks need the longer read.
    const size =
      (await readHeader(QUICK_HEADER_BYTES)) ??
      (await readHeader(IMAGE_HEADER_BYTES));
    return { h: size?.height ?? 0, w: size?.width ?? 0 };
  } finally {
    await handle.close();
  }
}

/**
 * Uses the OS thumbnailer (fast, and it understands every format the OS
 * does), falling back to decoding and resizing the image ourselves.
 */
async function createThumbnail(file: string) {
  try {
    return await nativeImage.createThumbnailFromPath(file, THUMBNAIL_BOX);
  } catch {
    const image = nativeImage.createFromPath(file);
    const { width } = image.getSize();
    return width > THUMBNAIL_BOX.width
      ? image.resize({ quality: "good", width: THUMBNAIL_BOX.width })
      : image;
  }
}

export const galleryIndex = new GalleryIndex();
