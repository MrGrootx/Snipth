import { createHash } from "node:crypto";
import type { Dirent, FSWatcher } from "node:fs";
import { watch } from "node:fs";
import {
  access,
  mkdir,
  open,
  readdir,
  readFile,
  rename,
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
const THUMBNAIL_BOX = { height: 1200, width: 600 };
const THUMBNAIL_QUALITY = 80;
const SCAN_CONCURRENCY = 32;
const PERSIST_DELAY_MS = 2000;
const TRASH_CONCURRENCY = 8;
const QUICK_HEADER_BYTES = 512;
const PRUNE_INTERVAL_MS = 10 * 60 * 1000;
const PRUNE_CONCURRENCY = 8;

const LISTING_MAX_AGE_MS = 30_000;

async function exists(file: string) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

interface ThumbnailJob {
  promise: Promise<string>;
  waiting: number;
}

function abortError() {
  return new DOMException("The request was aborted.", "AbortError");
}

function waitFor(job: ThumbnailJob, signal?: AbortSignal, counted = false) {
  if (!counted) {
    job.waiting += 1;
  }
  if (!signal) {
    return job.promise;
  }
  return new Promise<string>((resolve, reject) => {
    const onAbort = () => {
      job.waiting -= 1;
      reject(abortError());
    };
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });
    job.promise
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", onAbort));
  });
}

function saveDirectory() {
  return settingsStore.get().saveDirectory;
}

function indexFile() {
  return path.join(app.getPath("userData"), "gallery-index.json");
}

function thumbnailDir() {
  return path.join(app.getPath("userData"), "thumbnails");
}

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
    return new Map<string, CachedSize>();
  }
}

interface CachedSize {
  h: number;
  m: number;
  s: number;
  w: number;
}

class GalleryIndex {
  private sizes = new Map<string, CachedSize>();
  private sizesLoading: Promise<void> | null = null;
  private persistTimer: NodeJS.Timeout | null = null;
  private lastPruneAt = 0;
  private readonly thumbnailQueue = createLimiter(4);
  private readonly pendingThumbnails = new Map<string, ThumbnailJob>();
  private cached: { at: number; listing: GalleryListing } | null = null;
  private watcher: FSWatcher | null = null;
  private watchedDirectory: string | null = null;

  async list(): Promise<GalleryListing> {
    const directory = saveDirectory();
    const { cached } = this;
    if (
      cached &&
      cached.listing.directory === directory &&
      Date.now() - cached.at < LISTING_MAX_AGE_MS
    ) {
      return cached.listing;
    }
    const listing = await this.scan(directory);
    this.watch(directory);
    this.cached = this.watcher ? { at: Date.now(), listing } : null;
    return listing;
  }

  invalidate() {
    this.cached = null;
  }

  private watch(directory: string) {
    if (this.watchedDirectory === directory && this.watcher) {
      return;
    }
    this.watcher?.close();
    this.watcher = null;
    this.watchedDirectory = directory;
    try {
      this.watcher = watch(directory, () => this.invalidate());
      this.watcher.on("error", () => {
        this.watcher?.close();
        this.watcher = null;
        this.invalidate();
      });
    } catch {
      this.watcher = null;
    }
  }

  private async scan(directory: string): Promise<GalleryListing> {
    await this.loadSizes();

    let entries: Dirent[];
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch {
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

    const found = items
      .filter((item): item is GalleryItem => item !== null)
      .sort((a, b) => b.m - a.m);
    this.forgetMissing(directory, found);
    this.schedulePersist();
    this.pruneThumbnails(directory, found);
    return { directory, items: found };
  }

  private forgetMissing(directory: string, items: readonly GalleryItem[]) {
    const present = new Set(
      items.map((item) => path.join(directory, item.name))
    );
    for (const file of this.sizes.keys()) {
      if (path.dirname(file) === directory && !present.has(file)) {
        this.sizes.delete(file);
      }
    }
  }

  private pruneThumbnails(directory: string, items: readonly GalleryItem[]) {
    const now = Date.now();
    if (now - this.lastPruneAt < PRUNE_INTERVAL_MS) {
      return;
    }
    this.lastPruneAt = now;

    const keep = new Set(
      items.map((item) =>
        thumbnailName(path.join(directory, item.name), item.m, item.s)
      )
    );
    for (const pending of this.pendingThumbnails.keys()) {
      keep.add(path.basename(pending));
      keep.add(`${path.basename(pending)}.partial`);
    }
    removeStaleThumbnails(keep).catch((error) =>
      console.warn("[gallery] could not clean up thumbnails:", error)
    );
  }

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
    this.invalidate();
    this.schedulePersist();
    return { deleted: names.length - failed.length, failed };
  }

  async thumbnailFor(name: string, signal?: AbortSignal): Promise<string> {
    const file = resolveScreenshot(name);
    const info = await stat(file);
    const target = path.join(
      thumbnailDir(),
      thumbnailName(file, info.mtimeMs, info.size)
    );
    const pending = this.pendingThumbnails.get(target);
    if (pending) {
      return waitFor(pending, signal);
    }
    if (await exists(target)) {
      return target;
    }

    const job: ThumbnailJob = { promise: Promise.resolve(target), waiting: 1 };
    job.promise = this.thumbnailQueue(async () => {
      if (job.waiting === 0) {
        throw abortError();
      }
      await mkdir(thumbnailDir(), { recursive: true });
      const thumbnail = await createThumbnail(file);
      const partial = `${target}.partial`;
      await writeFile(partial, thumbnail.toJPEG(THUMBNAIL_QUALITY));
      await rename(partial, target);
      return target;
    }).finally(() => this.pendingThumbnails.delete(target));

    this.pendingThumbnails.set(target, job);
    return waitFor(job, signal, true);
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
        thumbnailName(file, info.m, info.s)
      );
      await rm(thumbnail, { force: true });
    }
  }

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

function thumbnailName(file: string, modified: number, size: number) {
  return `${hash(`${file}|${modified}|${size}`)}.jpg`;
}

async function removeStaleThumbnails(keep: ReadonlySet<string>) {
  let files: string[];
  try {
    files = await readdir(thumbnailDir());
  } catch {
    return;
  }
  const stale = files.filter(
    (file) => file.endsWith(".jpg") && !keep.has(file)
  );
  await mapLimit(stale, PRUNE_CONCURRENCY, (file) =>
    rm(path.join(thumbnailDir(), file), { force: true })
  );
  if (stale.length > 0) {
    console.info(`[gallery] removed ${stale.length} stale thumbnails`);
  }
}

async function readSizeFromFile(file: string) {
  const handle = await open(file, "r");
  try {
    const readHeader = async (length: number) => {
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await handle.read(buffer, 0, length, 0);
      return readImageSize(buffer.subarray(0, bytesRead));
    };

    const size =
      (await readHeader(QUICK_HEADER_BYTES)) ??
      (await readHeader(IMAGE_HEADER_BYTES));
    return { h: size?.height ?? 0, w: size?.width ?? 0 };
  } finally {
    await handle.close();
  }
}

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
