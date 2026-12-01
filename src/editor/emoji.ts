import { APP } from "@/shared/app-config";
export interface EmojiEntry {
  emoji: string;
  keywords: string;
  label: string;
}

export type EmojiGroupSlug =
  | "smileys"
  | "people"
  | "animals"
  | "food"
  | "travel"
  | "activities"
  | "objects"
  | "symbols"
  | "flags"
  | "other";

export interface EmojiGroup {
  emojis: EmojiEntry[];
  id: number;
  slug: EmojiGroupSlug;
}

export const DEFAULT_EMOJI = "👍";

const MAX_EMOJI_VERSION = 15;
const COMPONENT_GROUP = 2;

const GROUP_SLUGS: Record<number, EmojiGroupSlug> = {
  0: "smileys",
  1: "people",
  3: "animals",
  4: "food",
  5: "travel",
  6: "activities",
  7: "objects",
  8: "symbols",
  9: "flags",
};

interface RawEmoji {
  emoji: string;
  group?: number;
  label: string;
  order?: number;
  tags?: string[];
  version: number;
}

let catalog: Promise<EmojiGroup[]> | null = null;
let loaded: EmojiGroup[] | null = null;

export function loadedEmojiCatalog() {
  return loaded;
}

export function loadEmojiCatalog(): Promise<EmojiGroup[]> {
  catalog ??= import("emojibase-data/en/data.json").then(
    ({ default: data }) => {
      const groups = new Map<number, EmojiEntry[]>();
      const sorted = [...(data as unknown as RawEmoji[])].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0)
      );
      for (const item of sorted) {
        if (
          item.group === undefined ||
          item.group === COMPONENT_GROUP ||
          item.version > MAX_EMOJI_VERSION
        ) {
          continue;
        }
        const entries = groups.get(item.group) ?? [];
        entries.push({
          emoji: item.emoji,
          keywords: [item.label, ...(item.tags ?? [])].join(" ").toLowerCase(),
          label: item.label,
        });
        groups.set(item.group, entries);
      }
      loaded = [...groups].map(([id, emojis]) => ({
        emojis,
        id,
        slug: GROUP_SLUGS[id] ?? "other",
      }));
      return loaded;
    }
  );
  return catalog;
}

const WARM_CHUNK = 120;
const PICKER_FONT_PX = 20;

export function warmEmojiGlyphs(
  groups: readonly EmojiGroup[],
  fontFamily: string
) {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) {
    return () => undefined;
  }
  context.font = `${PICKER_FONT_PX * window.devicePixelRatio}px ${fontFamily}`;
  const emojis = groups.flatMap((group) =>
    group.emojis.map((entry) => entry.emoji)
  );
  let next = 0;
  let handle = 0;
  const drawChunk = () => {
    for (const emoji of emojis.slice(next, next + WARM_CHUNK)) {
      context.fillText(emoji, 0, PICKER_FONT_PX);
    }
    next += WARM_CHUNK;
    if (next < emojis.length) {
      handle = requestIdleCallback(drawChunk);
    }
  };
  handle = requestIdleCallback(drawChunk);
  return () => cancelIdleCallback(handle);
}

const RECENT_KEY = `${APP.slug}.recent-emoji`;
const RECENT_LIMIT = 16;

export function readRecentEmoji(): string[] {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(RECENT_KEY) ?? "[]"
    );
    return Array.isArray(stored)
      ? stored.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function rememberEmoji(emoji: string) {
  const recent = [
    emoji,
    ...readRecentEmoji().filter((item) => item !== emoji),
  ].slice(0, RECENT_LIMIT);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
  } catch {
    return recent;
  }
  return recent;
}
