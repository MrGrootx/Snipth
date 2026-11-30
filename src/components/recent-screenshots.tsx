import { Link } from "@tanstack/react-router";
import { ArrowRight, Copy, FolderOpen, ImageOff, Trash2 } from "lucide-react";
import type { MouseEvent } from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { copyScreenshot, revealScreenshot } from "@/actions/gallery";
import { TooltipButton } from "@/components/tooltip-button";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DeleteDialog } from "@/gallery/delete-dialog";
import { formatBytes, formatDate, formatRelative } from "@/gallery/format";
import { ImageViewer } from "@/gallery/image-viewer";
import { useGallery } from "@/gallery/use-gallery";
import { usePlatformLabels } from "@/hooks/use-platform";
import type { GalleryItem } from "@/shared/gallery";
import { thumbnailUrl } from "@/shared/gallery";

const RECENT_COUNT = 8;

/** Stops a row action from also opening the viewer. */
const stop = (event: MouseEvent) => event.stopPropagation();

/** The latest screenshots as a table; click a row to view it. */
export function RecentScreenshots() {
  const { t } = useTranslation();
  const { trash } = usePlatformLabels();
  const gallery = useGallery();
  const recent = gallery.items.slice(0, RECENT_COUNT);
  const [viewing, setViewing] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<readonly string[]>([]);

  const confirmDelete = async () => {
    const names = pendingDelete;
    setPendingDelete([]);
    setViewing(null);
    await gallery.remove(names);
  };

  return (
    <section className="flex flex-col gap-2">
      <header className="flex items-center justify-between px-1">
        <h2 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          {t("recent.title")}
        </h2>
        {gallery.total > 0 ? (
          <Link
            className={buttonVariants({ size: "sm", variant: "ghost" })}
            to="/gallery"
          >
            {t("recent.viewAll", { count: gallery.total.toLocaleString() })}
            <ArrowRight />
          </Link>
        ) : null}
      </header>

      <div className="bg-card overflow-hidden rounded-xl border">
        {recent.length === 0 ? (
          <div className="text-muted-foreground flex h-28 flex-col items-center justify-center gap-2 text-xs">
            <ImageOff className="size-5 opacity-60" />
            {gallery.loading ? t("recent.loading") : t("recent.empty")}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-16 pl-4">
                  {t("recent.preview")}
                </TableHead>
                <TableHead>{t("recent.name")}</TableHead>
                <TableHead className="w-28">{t("recent.size")}</TableHead>
                <TableHead className="w-28">{t("recent.taken")}</TableHead>
                <TableHead className="w-28 pr-4 text-right">
                  {t("recent.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recent.map((item, index) => (
                <RecentRow
                  item={item}
                  key={item.name}
                  onDelete={() => setPendingDelete([item.name])}
                  onOpen={() => setViewing(index)}
                  trash={trash}
                />
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <ImageViewer
        index={viewing}
        items={recent}
        onDelete={(item: GalleryItem) => setPendingDelete([item.name])}
        onIndexChange={setViewing}
      />
      <DeleteDialog
        names={pendingDelete}
        onCancel={() => setPendingDelete([])}
        onConfirm={confirmDelete}
      />
    </section>
  );
}

interface RecentRowProps {
  item: GalleryItem;
  onDelete: () => void;
  onOpen: () => void;
  trash: string;
}

function RecentRow({ item, onDelete, onOpen, trash }: RecentRowProps) {
  const { t } = useTranslation();

  return (
    <TableRow
      className="cursor-pointer"
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          onOpen();
        }
      }}
      tabIndex={0}
    >
      <TableCell className="pl-4">
        <img
          alt=""
          className="bg-muted h-9 w-12 rounded-md border object-cover"
          decoding="async"
          height={36}
          loading="lazy"
          src={thumbnailUrl(item)}
          width={48}
        />
      </TableCell>
      <TableCell className="max-w-0">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium" title={item.name}>
            {item.name}
          </span>
          {item.w > 0 ? (
            <span className="text-muted-foreground">
              {item.w} × {item.h}
            </span>
          ) : null}
        </div>
      </TableCell>
      <TableCell className="text-muted-foreground">
        {formatBytes(item.s)}
      </TableCell>
      <TableCell className="text-muted-foreground" title={formatDate(item.m)}>
        {formatRelative(item.m)}
      </TableCell>
      <TableCell className="pr-4">
        <div className="flex justify-end gap-1.5">
          <TooltipButton
            onClick={(event) => {
              stop(event);
              copyScreenshot(item.name);
            }}
            size="icon-sm"
            tooltip={t("recent.copy")}
            variant="secondary"
          >
            <Copy />
          </TooltipButton>
          <TooltipButton
            onClick={(event) => {
              stop(event);
              revealScreenshot(item.name);
            }}
            size="icon-sm"
            tooltip={t("recent.reveal")}
            variant="secondary"
          >
            <FolderOpen />
          </TooltipButton>
          <TooltipButton
            className="hover:bg-destructive/15 hover:text-destructive"
            onClick={(event) => {
              stop(event);
              onDelete();
            }}
            size="icon-sm"
            tooltip={t("recent.delete", { trash })}
            variant="secondary"
          >
            <Trash2 />
          </TooltipButton>
        </div>
      </TableCell>
    </TableRow>
  );
}
