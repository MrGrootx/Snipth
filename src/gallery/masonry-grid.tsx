import { useVirtualizer } from "@tanstack/react-virtual";
import { cn } from "cn";
import { Check, ImageOff } from "lucide-react";
import type { MouseEvent } from "react";
import { memo, useEffect, useLayoutEffect, useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { GalleryItem } from "@/shared/gallery";
import { thumbnailUrl } from "@/shared/gallery";

const GAP = 10;
const PADDING = 20;
/** Very wide or very tall shots are cropped to stay readable in the grid. */
const MIN_ASPECT = 0.35;
const MAX_ASPECT = 3;

interface MasonryGridProps {
  items: readonly GalleryItem[];
  onOpen: (index: number) => void;
  onToggle: (name: string, extend: boolean) => void;
  selected: ReadonlySet<string>;
  selecting: boolean;
  /** Preferred column width; the real width stretches to fill the row. */
  tileWidth: number;
}

function useElementWidth(element: HTMLElement | null) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width)
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return width;
}

/**
 * A virtualized masonry grid: TanStack Virtual's lanes place each tile in
 * the shortest column, and only the tiles near the viewport are rendered,
 * so the grid stays smooth with any number of screenshots.
 */
export function MasonryGrid({
  items,
  onOpen,
  onToggle,
  selected,
  selecting,
  tileWidth,
}: MasonryGridProps) {
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const width = Math.max(0, useElementWidth(viewport) - PADDING * 2);

  const lanes = Math.max(1, Math.floor((width + GAP) / (tileWidth + GAP)));
  const columnWidth = lanes > 0 ? (width - GAP * (lanes - 1)) / lanes : 0;

  const heightOf = (item: GalleryItem) => {
    const aspect = item.w > 0 && item.h > 0 ? item.h / item.w : 9 / 16;
    return Math.round(
      columnWidth * Math.min(Math.max(aspect, MIN_ASPECT), MAX_ASPECT)
    );
  };

  const virtualizer = useVirtualizer({
    count: items.length,
    estimateSize: (index) => heightOf(items[index]),
    gap: GAP,
    getItemKey: (index) => items[index].name,
    getScrollElement: () => viewport,
    lanes,
    overscan: 4,
    paddingEnd: PADDING,
    paddingStart: PADDING,
  });

  // Tile sizes are computed rather than measured, so re-run the layout
  // whenever the inputs to `heightOf` change.
  // biome-ignore lint/correctness/useExhaustiveDependencies: these values feed estimateSize.
  useEffect(() => {
    virtualizer.measure();
  }, [columnWidth, items, lanes, virtualizer]);

  return (
    <ScrollArea className="h-full" viewportRef={setViewport}>
      <div
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {columnWidth > 0
          ? virtualizer.getVirtualItems().map((row) => {
              const item = items[row.index];
              return (
                <Tile
                  height={row.size}
                  index={row.index}
                  isSelected={selected.has(item.name)}
                  item={item}
                  key={row.key}
                  left={PADDING + row.lane * (columnWidth + GAP)}
                  onOpen={onOpen}
                  onToggle={onToggle}
                  selecting={selecting}
                  top={row.start}
                  width={columnWidth}
                />
              );
            })
          : null}
      </div>
    </ScrollArea>
  );
}

interface TileProps {
  height: number;
  index: number;
  isSelected: boolean;
  item: GalleryItem;
  left: number;
  onOpen: (index: number) => void;
  onToggle: (name: string, extend: boolean) => void;
  selecting: boolean;
  top: number;
  width: number;
}

/** One screenshot in the grid. */
function TileView({
  height,
  index,
  isSelected,
  item,
  left,
  onOpen,
  onToggle,
  selecting,
  top,
  width,
}: TileProps) {
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">(
    "loading"
  );

  const onClick = (event: MouseEvent) => {
    // Ctrl/⌘ or Shift click, or any click in selection mode, selects.
    if (selecting || event.ctrlKey || event.metaKey || event.shiftKey) {
      onToggle(item.name, event.shiftKey);
    } else {
      onOpen(index);
    }
  };

  return (
    <button
      aria-label={item.name}
      aria-pressed={isSelected}
      className={cn(
        "group bg-muted absolute overflow-hidden rounded-lg text-left outline-none",
        "ring-offset-background focus-visible:ring-ring ring-offset-2 focus-visible:ring-2",
        // The ring sits 2px outside the tile, leaving a visible gap around it.
        isSelected && "ring-primary ring-2",
        status === "loading" && "animate-pulse"
      )}
      onClick={onClick}
      style={{ height, left, top, width }}
      type="button"
    >
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: onLoad only fades the thumbnail in. */}
      <img
        alt=""
        className={cn(
          "size-full object-cover transition-[opacity,transform] duration-300",
          status === "loaded" ? "opacity-100" : "opacity-0",
          "group-hover:scale-[1.02]",
          isSelected && "scale-[0.97] rounded-md"
        )}
        decoding="async"
        draggable={false}
        height={height}
        loading="lazy"
        onError={() => setStatus("failed")}
        onLoad={() => setStatus("loaded")}
        src={thumbnailUrl(item)}
        width={width}
      />

      {status === "failed" ? (
        <span className="text-muted-foreground absolute inset-0 grid place-items-center">
          <ImageOff className="size-6" />
        </span>
      ) : null}

      <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 to-transparent px-2.5 pt-6 pb-2 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
        {item.name}
      </span>

      <span
        className={cn(
          "absolute top-2 left-2 grid size-5 place-items-center rounded-full border-2 border-white/90 shadow transition-opacity",
          isSelected
            ? "border-primary bg-primary text-primary-foreground opacity-100"
            : "bg-black/30 opacity-0 group-hover:opacity-100",
          selecting && "opacity-100"
        )}
      >
        {isSelected ? <Check className="size-3" strokeWidth={3} /> : null}
      </span>
    </button>
  );
}

/** Memoized so scrolling only re-renders tiles whose props changed. */
const Tile = memo(TileView);
