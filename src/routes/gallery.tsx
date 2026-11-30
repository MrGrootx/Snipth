import { createFileRoute } from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckSquare,
  Image as ImageIcon,
  ImageOff,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { TooltipButton } from "@/components/tooltip-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DeleteDialog } from "@/gallery/delete-dialog";
import { ImageViewer } from "@/gallery/image-viewer";
import { MasonryGrid } from "@/gallery/masonry-grid";
import type { GallerySort } from "@/gallery/use-gallery";
import { useGallery } from "@/gallery/use-gallery";
import { useSelection } from "@/gallery/use-selection";
import type { GalleryItem } from "@/shared/gallery";

/** Shown in this order in the sort menu. */
const SORT_OPTIONS: readonly { label: string; value: GallerySort }[] = [
  { label: "Newest first", value: "newest" },
  { label: "Oldest first", value: "oldest" },
  { label: "Largest first", value: "largest" },
  { label: "Name", value: "name" },
];

const TILE_WIDTH = { default: 240, max: 420, min: 140 };

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
  );
}

function GalleryPage() {
  const gallery = useGallery();
  const order = useMemo(
    () => gallery.items.map((item) => item.name),
    [gallery.items]
  );
  const { clear, selectAll, selected, toggle } = useSelection(order);
  const [selecting, setSelecting] = useState(false);
  const [tileWidth, setTileWidth] = useState(TILE_WIDTH.default);
  const [viewing, setViewing] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<readonly string[]>([]);

  const exitSelection = useCallback(() => {
    clear();
    setSelecting(false);
  }, [clear]);

  const confirmDelete = async () => {
    const names = pendingDelete;
    setPendingDelete([]);
    // Keep the viewer on a neighbouring screenshot after deleting.
    if (viewing !== null) {
      const remaining = gallery.items.length - names.length;
      setViewing(remaining > 0 ? Math.min(viewing, remaining - 1) : null);
    }
    exitSelection();
    await gallery.remove(names);
  };

  // Ctrl/⌘+A selects all, Delete trashes the selection, Esc clears it.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target) || viewing !== null) {
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
        event.preventDefault();
        setSelecting(true);
        selectAll();
      } else if (event.key === "Delete" && selected.size > 0) {
        setPendingDelete([...selected]);
      } else if (event.key === "Escape") {
        exitSelection();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [exitSelection, selectAll, selected, viewing]);

  const onToggle = useCallback(
    (name: string, extend: boolean) => {
      setSelecting(true);
      toggle(name, extend);
    },
    [toggle]
  );

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
        {selected.size > 0 ? (
          <SelectionBar
            count={selected.size}
            onClear={exitSelection}
            onDelete={() => setPendingDelete([...selected])}
            onSelectAll={selectAll}
            total={gallery.items.length}
          />
        ) : (
          <>
            <div className="relative w-64">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
              <Input
                aria-label="Search screenshots"
                className="h-8 pl-8"
                onChange={(event) => gallery.setQuery(event.target.value)}
                placeholder="Search by name…"
                value={gallery.query}
              />
            </div>
            <span className="text-muted-foreground text-xs tabular-nums">
              {gallery.items.length === gallery.total
                ? `${gallery.total.toLocaleString()} screenshots`
                : `${gallery.items.length.toLocaleString()} of ${gallery.total.toLocaleString()}`}
            </span>
            <div className="flex-1" />
            <Select
              onValueChange={(value) => gallery.setSort(value as GallerySort)}
              value={gallery.sort}
            >
              <SelectTrigger
                aria-label="Sort"
                className="w-36 data-[size=default]:h-8"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map(({ label, value }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="border-input bg-input/20 dark:bg-input/30 flex h-8 items-center gap-2 rounded-md border px-2.5">
                  <ImageIcon className="text-muted-foreground size-3" />
                  <Slider
                    aria-label="Thumbnail size"
                    className="w-20"
                    max={TILE_WIDTH.max}
                    min={TILE_WIDTH.min}
                    onValueChange={([value]) => setTileWidth(value)}
                    step={10}
                    value={[tileWidth]}
                  />
                  <ImageIcon className="text-muted-foreground size-4" />
                </div>
              </TooltipTrigger>
              <TooltipContent side="bottom">Thumbnail size</TooltipContent>
            </Tooltip>
            <TooltipButton
              onClick={() => setSelecting((value) => !value)}
              side="bottom"
              size="icon-lg"
              tooltip="Select screenshots"
              variant={selecting ? "secondary" : "outline"}
            >
              <CheckSquare />
            </TooltipButton>
            <TooltipButton
              onClick={() => gallery.refresh()}
              side="bottom"
              size="icon-lg"
              tooltip="Refresh"
              variant="outline"
            >
              <RefreshCw />
            </TooltipButton>
          </>
        )}
      </div>

      <div className="min-h-0 flex-1">
        {gallery.items.length > 0 ? (
          <MasonryGrid
            items={gallery.items}
            onOpen={setViewing}
            onToggle={onToggle}
            selected={selected}
            selecting={selecting}
            tileWidth={tileWidth}
          />
        ) : (
          <EmptyState
            error={gallery.error}
            filtered={gallery.total > 0}
            loading={gallery.loading}
            onRetry={gallery.refresh}
          />
        )}
      </div>

      <ImageViewer
        index={viewing}
        items={gallery.items}
        onDelete={(item: GalleryItem) => setPendingDelete([item.name])}
        onIndexChange={setViewing}
      />
      <DeleteDialog
        names={pendingDelete}
        onCancel={() => setPendingDelete([])}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

interface SelectionBarProps {
  count: number;
  onClear: () => void;
  onDelete: () => void;
  onSelectAll: () => void;
  total: number;
}

function SelectionBar({
  count,
  onClear,
  onDelete,
  onSelectAll,
  total,
}: SelectionBarProps) {
  return (
    <>
      <TooltipButton
        onClick={onClear}
        shortcut={["Esc"]}
        side="bottom"
        size="icon-lg"
        tooltip="Clear selection"
        variant="outline"
      >
        <X />
      </TooltipButton>
      <span className="bg-secondary text-secondary-foreground flex h-8 items-center rounded-md px-3 text-xs font-medium tabular-nums">
        {count.toLocaleString()} of {total.toLocaleString()} selected
      </span>
      <TooltipButton
        disabled={count >= total}
        onClick={onSelectAll}
        shortcut={["Ctrl", "A"]}
        side="bottom"
        size="lg"
        tooltip="Select every screenshot shown"
        variant="outline"
      >
        <CheckSquare />
        Select all
      </TooltipButton>
      <div className="flex-1" />
      <TooltipButton
        onClick={onDelete}
        shortcut={["Del"]}
        side="bottom"
        size="lg"
        tooltip="Move the selected screenshots to the trash"
        variant="destructive"
      >
        <Trash2 />
        Delete {count.toLocaleString()}
      </TooltipButton>
    </>
  );
}

interface EmptyStateProps {
  error: string | null;
  filtered: boolean;
  loading: boolean;
  onRetry: () => void;
}

function EmptyState({ error, filtered, loading, onRetry }: EmptyStateProps) {
  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-sm">
        <AlertTriangle className="text-destructive size-8" />
        <p className="font-medium">Couldn’t load your screenshots.</p>
        <p className="text-muted-foreground max-w-sm text-center text-xs">
          {error}
        </p>
        <Button onClick={onRetry} size="sm" variant="secondary">
          <RefreshCw />
          Try again
        </Button>
      </div>
    );
  }
  if (loading) {
    return (
      <div className="text-muted-foreground flex h-full items-center justify-center gap-2 text-sm">
        <Loader2 className="size-4 animate-spin" />
        Looking for screenshots…
      </div>
    );
  }
  return (
    <div className="text-muted-foreground flex h-full flex-col items-center justify-center gap-2 text-sm">
      <ImageOff className="size-8 opacity-60" />
      {filtered
        ? "No screenshots match your search."
        : "Screenshots you save will show up here."}
    </div>
  );
}

export const Route = createFileRoute("/gallery")({
  component: GalleryPage,
});
