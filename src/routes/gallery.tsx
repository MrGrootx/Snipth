import { createFileRoute } from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckSquare,
  Image as ImageIcon,
  ImageOff,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { GallerySkeleton } from "@/components/loading-skeletons";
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
import { usePlatformLabels } from "@/hooks/use-platform";
import type { GalleryItem } from "@/shared/gallery";

const SORT_OPTIONS: readonly GallerySort[] = [
  "newest",
  "oldest",
  "largest",
  "name",
];

const TILE_WIDTH = { default: 240, max: 420, min: 140 };

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
  );
}

function GalleryPage() {
  const { t } = useTranslation();
  const gallery = useGallery();
  const order = useMemo(
    () => gallery.items.map((item) => item.name),
    [gallery.items]
  );
  const { clear, selectAll, selected, toggle } = useSelection(order);
  const [selecting, setSelecting] = useState(false);
  const [tileWidth, setTileWidth] = useState(TILE_WIDTH.default);
  const [viewing, setViewing] = useState<string | null>(null);
  const viewingIndex = viewing === null ? -1 : order.indexOf(viewing);
  const viewerIndex = viewingIndex >= 0 ? viewingIndex : null;
  const showIndex = useCallback(
    (index: number | null) =>
      setViewing(index === null ? null : (order[index] ?? null)),
    [order]
  );
  const [pendingDelete, setPendingDelete] = useState<readonly string[]>([]);

  const exitSelection = useCallback(() => {
    clear();
    setSelecting(false);
  }, [clear]);

  const confirmDelete = async () => {
    const names = pendingDelete;
    setPendingDelete([]);
    if (viewing !== null && names.includes(viewing)) {
      const doomed = new Set(names);
      const remaining = order.filter((name) => !doomed.has(name));
      setViewing(
        remaining[Math.min(viewingIndex, remaining.length - 1)] ?? null
      );
    }
    exitSelection();
    await gallery.remove(names);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        isTyping(event.target) ||
        viewerIndex !== null ||
        pendingDelete.length > 0
      ) {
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
  }, [exitSelection, pendingDelete, selectAll, selected, viewerIndex]);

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
                aria-label={t("gallery.searchLabel")}
                className="h-8 pl-8"
                onChange={(event) => gallery.setQuery(event.target.value)}
                placeholder={t("gallery.searchPlaceholder")}
                value={gallery.query}
              />
            </div>
            <span className="text-muted-foreground text-xs tabular-nums">
              {gallery.items.length === gallery.total
                ? t("gallery.count", { count: gallery.total })
                : t("gallery.countFiltered", {
                    shown: gallery.items.length,
                    total: gallery.total,
                  })}
            </span>
            <div className="flex-1" />
            <Select
              onValueChange={(value) => gallery.setSort(value as GallerySort)}
              value={gallery.sort}
            >
              <SelectTrigger
                aria-label={t("gallery.sortLabel")}
                className="w-36 data-[size=default]:h-8"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`gallery.sort.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="border-input bg-input/20 dark:bg-input/30 flex h-8 items-center gap-2 rounded-md border px-2.5">
                  <ImageIcon className="text-muted-foreground size-3" />
                  <Slider
                    aria-label={t("gallery.thumbnailSize")}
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
              <TooltipContent side="bottom">
                {t("gallery.thumbnailSize")}
              </TooltipContent>
            </Tooltip>
            <TooltipButton
              onClick={() => setSelecting((value) => !value)}
              side="bottom"
              size="icon-lg"
              tooltip={t("gallery.select")}
              variant={selecting ? "secondary" : "outline"}
            >
              <CheckSquare />
            </TooltipButton>
            <TooltipButton
              onClick={() => gallery.refresh()}
              side="bottom"
              size="icon-lg"
              tooltip={t("gallery.refresh")}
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
            onOpen={showIndex}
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
        index={viewerIndex}
        items={gallery.items}
        onDelete={(item: GalleryItem) => setPendingDelete([item.name])}
        onIndexChange={showIndex}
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
  const { t } = useTranslation();
  const { mod, trash } = usePlatformLabels();
  return (
    <>
      <TooltipButton
        onClick={onClear}
        shortcut={["Esc"]}
        side="bottom"
        size="icon-lg"
        tooltip={t("gallery.clearSelection")}
        variant="outline"
      >
        <X />
      </TooltipButton>
      <span className="bg-secondary text-secondary-foreground flex h-8 items-center rounded-md px-3 text-xs font-medium tabular-nums">
        {t("gallery.selectedCount", { count, total })}
      </span>
      <TooltipButton
        disabled={count >= total}
        onClick={onSelectAll}
        shortcut={[mod, "A"]}
        side="bottom"
        size="lg"
        tooltip={t("gallery.selectAllTooltip")}
        variant="outline"
      >
        <CheckSquare />
        {t("gallery.selectAll")}
      </TooltipButton>
      <div className="flex-1" />
      <TooltipButton
        onClick={onDelete}
        shortcut={["Del"]}
        side="bottom"
        size="lg"
        tooltip={t("gallery.deleteSelectedTooltip", { trash })}
        variant="destructive"
      >
        <Trash2 />
        {t("gallery.deleteCount", { count })}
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
  const { t } = useTranslation();
  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-sm">
        <AlertTriangle className="text-destructive size-8" />
        <p className="font-medium">{t("gallery.loadError")}</p>
        <p className="text-muted-foreground max-w-sm text-center text-xs">
          {error}
        </p>
        <Button onClick={onRetry} size="sm" variant="secondary">
          <RefreshCw />
          {t("common.retry")}
        </Button>
      </div>
    );
  }
  if (loading) {
    return <GallerySkeleton />;
  }
  return (
    <div className="text-muted-foreground flex h-full flex-col items-center justify-center gap-2 text-sm">
      <ImageOff className="size-8 opacity-60" />
      {filtered ? t("gallery.noMatches") : t("gallery.empty")}
    </div>
  );
}

export const Route = createFileRoute("/gallery")({
  component: GalleryPage,
});
