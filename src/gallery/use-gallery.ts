import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useMemo, useState } from "react";
import { listGallery, trashScreenshots } from "@/actions/gallery";
import type { GalleryItem, GalleryListing } from "@/shared/gallery";
import { queryKeys } from "@/utils/query-client";

export type GallerySort = "newest" | "oldest" | "largest" | "name";

const nameCollator = new Intl.Collator(undefined, { numeric: true });

const COMPARE: Record<GallerySort, (a: GalleryItem, b: GalleryItem) => number> =
  {
    largest: (a, b) => b.s - a.s,
    name: (a, b) => nameCollator.compare(a.name, b.name),
    newest: (a, b) => b.m - a.m,
    oldest: (a, b) => a.m - b.m,
  };

const NO_ITEMS: GalleryItem[] = [];

export function useGallery() {
  const client = useQueryClient();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<GallerySort>("newest");
  const deferredQuery = useDeferredValue(query);

  const listing = useQuery({
    queryFn: listGallery,
    queryKey: queryKeys.gallery,
  });
  const items = listing.data?.items ?? NO_ITEMS;

  const visible = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    if (!needle && sort === "newest") {
      return items;
    }
    const matching = needle
      ? items.filter((item) => item.name.toLowerCase().includes(needle))
      : items;
    return [...matching].sort(COMPARE[sort]);
  }, [items, deferredQuery, sort]);

  const trash = useMutation({
    mutationFn: (names: readonly string[]) => trashScreenshots([...names]),
    onMutate: async (names) => {
      await client.cancelQueries({ queryKey: queryKeys.gallery });
      const doomed = new Set(names);
      client.setQueryData<GalleryListing>(queryKeys.gallery, (current) =>
        current
          ? {
              ...current,
              items: current.items.filter((item) => !doomed.has(item.name)),
            }
          : current
      );
    },
    onSettled: (result) => {
      if (!result || result.failed.length > 0) {
        client.invalidateQueries({ queryKey: queryKeys.gallery });
      }
    },
  });

  return {
    directory: listing.data?.directory ?? "",
    error: listing.error ? listing.error.message : null,
    items: visible,
    loading: listing.isPending,
    query,
    refresh: () => listing.refetch(),
    remove: (names: readonly string[]) => trash.mutateAsync(names),
    setQuery,
    setSort,
    sort,
    total: items.length,
  };
}
