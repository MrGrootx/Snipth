import {
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  FolderOpen,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  copyScreenshot,
  openScreenshot,
  revealScreenshot,
} from "@/actions/gallery";
import { TooltipButton } from "@/components/tooltip-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import type { GalleryItem } from "@/shared/gallery";
import { imageUrl, thumbnailUrl } from "@/shared/gallery";
import { formatBytes, formatDate } from "./format";

interface ImageViewerProps {
  index: number | null;
  items: readonly GalleryItem[];
  onDelete: (item: GalleryItem) => void;
  onIndexChange: (index: number | null) => void;
}

/** A quick look at one screenshot, with ← → to flip through the rest. */
export function ImageViewer({
  index,
  items,
  onDelete,
  onIndexChange,
}: ImageViewerProps) {
  const item = index === null ? undefined : items[index];
  const [fullLoaded, setFullLoaded] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset per image.
  useEffect(() => {
    setFullLoaded(false);
  }, [item?.name]);

  const step = (delta: number) => {
    if (index === null || items.length === 0) {
      return;
    }
    onIndexChange((index + delta + items.length) % items.length);
  };

  return (
    <Dialog
      onOpenChange={(open) => !open && onIndexChange(null)}
      open={item !== undefined}
    >
      <DialogContent
        className="flex h-[min(88vh,900px)] w-[min(92vw,1280px)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            step(1);
          } else if (event.key === "ArrowLeft") {
            step(-1);
          } else if (event.key === "Delete" && item) {
            onDelete(item);
          } else if (
            (event.ctrlKey || event.metaKey) &&
            event.key === "c" &&
            item
          ) {
            copyScreenshot(item.name);
          }
        }}
        // Focus the viewer itself (not its first button) so no tooltip pops
        // up and Esc / arrow keys work straight away.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement | null)?.focus();
        }}
        showCloseButton={false}
      >
        {item ? (
          <>
            <header className="flex items-center gap-1.5 border-b px-4 py-3">
              <div className="mr-2 flex min-w-0 flex-1 flex-col">
                <DialogTitle className="truncate text-sm">
                  {item.name}
                </DialogTitle>
                <DialogDescription className="text-xs">
                  {item.w > 0 ? `${item.w} × ${item.h} · ` : ""}
                  {formatBytes(item.s)} · {formatDate(item.m)}
                  {index === null
                    ? ""
                    : ` · ${(index + 1).toLocaleString()} of ${items.length.toLocaleString()}`}
                </DialogDescription>
              </div>
              <TooltipButton
                onClick={() => copyScreenshot(item.name)}
                shortcut={["Ctrl", "C"]}
                side="bottom"
                size="icon-lg"
                tooltip="Copy image"
                variant="secondary"
              >
                <Copy />
              </TooltipButton>
              <TooltipButton
                onClick={() => openScreenshot(item.name)}
                side="bottom"
                size="icon-lg"
                tooltip="Open in default app"
                variant="secondary"
              >
                <ExternalLink />
              </TooltipButton>
              <TooltipButton
                onClick={() => revealScreenshot(item.name)}
                side="bottom"
                size="icon-lg"
                tooltip="Show in folder"
                variant="secondary"
              >
                <FolderOpen />
              </TooltipButton>
              <TooltipButton
                onClick={() => onDelete(item)}
                shortcut={["Del"]}
                side="bottom"
                size="icon-lg"
                tooltip="Move to trash"
                variant="destructive"
              >
                <Trash2 />
              </TooltipButton>
              <Separator
                className="mx-1 h-5! self-center!"
                orientation="vertical"
              />
              <TooltipButton
                onClick={() => onIndexChange(null)}
                shortcut={["Esc"]}
                side="bottom"
                size="icon-lg"
                tooltip="Close"
                variant="secondary"
              >
                <X />
              </TooltipButton>
            </header>

            <div className="relative min-h-0 flex-1 bg-black/40">
              {/* The thumbnail shows instantly; the full image fades in on top. */}
              <img
                alt=""
                className="absolute inset-0 size-full object-contain p-4 blur-[2px]"
                height={item.h || undefined}
                src={thumbnailUrl(item)}
                width={item.w || undefined}
              />
              {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: onLoad only reveals the full image. */}
              <img
                alt={item.name}
                className="absolute inset-0 size-full object-contain p-4 transition-opacity duration-200"
                decoding="async"
                height={item.h || undefined}
                key={item.name}
                onLoad={() => setFullLoaded(true)}
                src={imageUrl(item)}
                style={{ opacity: fullLoaded ? 1 : 0 }}
                width={item.w || undefined}
              />

              {items.length > 1 ? (
                <>
                  <TooltipButton
                    className="absolute top-1/2 left-3 -translate-y-1/2 rounded-full"
                    onClick={() => step(-1)}
                    shortcut={["←"]}
                    side="right"
                    size="icon-lg"
                    tooltip="Previous"
                    variant="secondary"
                  >
                    <ChevronLeft />
                  </TooltipButton>
                  <TooltipButton
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full"
                    onClick={() => step(1)}
                    shortcut={["→"]}
                    side="left"
                    size="icon-lg"
                    tooltip="Next"
                    variant="secondary"
                  >
                    <ChevronRight />
                  </TooltipButton>
                </>
              ) : null}
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
