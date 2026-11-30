import {
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  FolderOpen,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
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
import { usePlatformLabels } from "@/hooks/use-platform";
import type { GalleryItem } from "@/shared/gallery";
import { imageUrl, thumbnailUrl } from "@/shared/gallery";
import { formatBytes, formatDate } from "./format";

interface ImageViewerProps {
  index: number | null;
  items: readonly GalleryItem[];
  onDelete: (item: GalleryItem) => void;
  onIndexChange: (index: number | null) => void;
}

const NAV_BUTTON_CLASS =
  "absolute inset-y-0 my-auto size-11 rounded-full active:not-aria-[haspopup]:translate-y-0 [&_svg:not([class*='size-'])]:size-5";

export function ImageViewer({
  index,
  items,
  onDelete,
  onIndexChange,
}: ImageViewerProps) {
  const { t } = useTranslation();
  const item = index === null ? undefined : items[index];
  const { mod, trash } = usePlatformLabels();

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
                    : ` · ${t("viewer.position", { index: index + 1, total: items.length })}`}
                </DialogDescription>
              </div>
              <TooltipButton
                onClick={() => copyScreenshot(item.name)}
                shortcut={[mod, "C"]}
                side="bottom"
                size="icon-lg"
                tooltip={t("recent.copy")}
                variant="secondary"
              >
                <Copy />
              </TooltipButton>
              <TooltipButton
                onClick={() => openScreenshot(item.name)}
                side="bottom"
                size="icon-lg"
                tooltip={t("viewer.openExternal")}
                variant="secondary"
              >
                <ExternalLink />
              </TooltipButton>
              <TooltipButton
                onClick={() => revealScreenshot(item.name)}
                side="bottom"
                size="icon-lg"
                tooltip={t("recent.reveal")}
                variant="secondary"
              >
                <FolderOpen />
              </TooltipButton>
              <TooltipButton
                onClick={() => onDelete(item)}
                shortcut={["Del"]}
                side="bottom"
                size="icon-lg"
                tooltip={t("recent.delete", { trash })}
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
                tooltip={t("common.close")}
                variant="secondary"
              >
                <X />
              </TooltipButton>
            </header>

            <div className="relative min-h-0 flex-1 bg-black/40">
              <img
                alt=""
                className="absolute inset-0 size-full object-contain p-4 blur-[2px]"
                height={item.h || undefined}
                src={thumbnailUrl(item)}
                width={item.w || undefined}
              />
              <FullImage item={item} key={item.name} />

              {items.length > 1 ? (
                <>
                  <TooltipButton
                    className={`${NAV_BUTTON_CLASS} left-3`}
                    onClick={() => step(-1)}
                    shortcut={["←"]}
                    side="right"
                    size="icon-lg"
                    tooltip={t("viewer.previous")}
                    variant="secondary"
                  >
                    <ChevronLeft />
                  </TooltipButton>
                  <TooltipButton
                    className={`${NAV_BUTTON_CLASS} right-3`}
                    onClick={() => step(1)}
                    shortcut={["→"]}
                    side="left"
                    size="icon-lg"
                    tooltip={t("viewer.next")}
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

function FullImage({ item }: { item: GalleryItem }) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    imageRef.current
      ?.decode()
      .then(() => active && setReady(true))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return (
    <img
      alt={item.name}
      className="absolute inset-0 size-full object-contain p-4 transition-opacity duration-200"
      height={item.h || undefined}
      ref={imageRef}
      src={imageUrl(item)}
      style={{ opacity: ready ? 1 : 0 }}
      width={item.w || undefined}
    />
  );
}
