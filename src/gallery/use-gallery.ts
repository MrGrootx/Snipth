import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";
import { listGallery, trashScreenshots } from "@/actions/gallery";
import type { GalleryItem, GalleryListing } from "@/shared/gallery";

export type GallerySort = "newest" | "oldest" | "largest" | "name";

const COMPARE: Record<GallerySort, (a: GalleryItem, b: GalleryItem) => number> =
  {
    largest: (a, b) => b.s - a.s,
    name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }),
    newest: (a, b) => b.m - a.m,
    oldest: (a, b) => a.m - b.m,
  };

/**
 * The last listing, kept across page visits so returning to the gallery
 * shows the grid immediately while a fresh scan runs in the background.
 */
let lastListing: GalleryListing | null = null;

/**
 * Loads the screenshots folder and keeps it fresh: it re-scans when the
 * window regains focus (e.g. after taking a screenshot).
 */
export function useGallery() {
  const [items, setItems] = useState<GalleryItem[]>(lastListing?.items ?? []);
  const [directory, setDirectory] = useState(lastListing?.directory ?? "");
  const [loading, setLoading] = useState(lastListing === null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<GallerySort>("newest");
  // Filtering 100k names on every keystroke would stutter; let React defer it.
  const deferredQuery = useDeferredValue(query);

  const refresh = useCallback(async () => {
    try {
      const listing = await listGallery();
      lastListing = listing;
      setItems(listing.items);
      setDirectory(listing.directory);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);

  const visible = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    const matching = needle
      ? items.filter((item) => item.name.toLowerCase().includes(needle))
      : items;
    return [...matching].sort(COMPARE[sort]);
  }, [items, deferredQuery, sort]);

  /** Moves files to the trash and drops them from the grid right away. */
  const remove = useCallback(
    async (names: readonly string[]) => {
      const doomed = new Set(names);
      setItems((current) => {
        const kept = current.filter((item) => !doomed.has(item.name));
        if (lastListing) {
          lastListing = { ...lastListing, items: kept };
        }
        return kept;
      });
      const result = await trashScreenshots([...names]);
      if (result.failed.length > 0) {
        // Bring back whatever could not be deleted.
        await refresh();
      }
      return result;
    },
    [refresh]
  );

  return {
    directory,
    items: visible,
    error,
    loading,
    query,
    refresh,
    remove,
    setQuery,
    setSort,
    sort,
    total: items.length,
  };
}
