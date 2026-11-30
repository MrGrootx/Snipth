import { Link } from "@tanstack/react-router";
import { ArrowRight, Copy, FolderOpen, ImageOff, Trash2 } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { copyScreenshot, revealScreenshot } from "@/actions/gallery";
import { TooltipButton } from "@/components/tooltip-button";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
import { useNow } from "@/hooks/use-now";
import { usePlatformLabels } from "@/hooks/use-platform";
import type { GalleryItem } from "@/shared/gallery";
import { thumbnailUrl } from "@/shared/gallery";

const RECENT_COUNT = 8;

const stop = (event: MouseEvent) => event.stopPropagation();

export function RecentScreenshots() {
  const { t } = useTranslation();
  const { trash } = usePlatformLabels();
  const gallery = useGallery();
  const recent = gallery.items.slice(0, RECENT_COUNT);
  // Keeps "Taken" labels like "5 minutes ago" current.
  const now = useNow();
  // Tracked by name so a refresh that adds a screenshot can't switch images.
  const [viewing, setViewing] = useState<string | null>(null);
  const viewingIndex = recent.findIndex((item) => item.name === viewing);
  const [pendingDelete, setPendingDelete] = useState<readonly string[]>([]);

  const confirmDelete = async () => {
    const names = pendingDelete;
    setPendingDelete([]);
    setViewing(null);
    await gallery.remove(names);
  };

  return (
    <section className="flex flex-col gap-2">
      {/* The button overlaps the row's spacing (negative margin) so this
          heading row is as tall as the other sections' plain headings, and
          the gaps around every section heading match. */}
      <header className="flex h-4 items-center justify-between px-1">
        <h2 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          {t("recent.title")}
        </h2>
        {gallery.loading ? <Skeleton className="-my-1 h-6 w-24" /> : null}
        {!gallery.loading && gallery.total > 0 ? (
          <Link
            className={buttonVariants({
              className: "-my-1.5",
              size: "sm",
              variant: "ghost",
            })}
            to="/gallery"
          >
            {t("recent.viewAll", { count: gallery.total })}
            <ArrowRight />
          </Link>
        ) : null}
      </header>

      <div className="bg-card overflow-hidden rounded-xl border">
        {gallery.loading ? (
          <RecentTable>
            <RecentSkeletonRows />
          </RecentTable>
        ) : null}
        {!gallery.loading && recent.length === 0 ? (
          <div className="text-muted-foreground flex h-28 flex-col items-center justify-center gap-2 text-xs">
            <ImageOff className="size-5 opacity-60" />
            {t("recent.empty")}
          </div>
        ) : null}
        {!gallery.loading && recent.length > 0 ? (
          <RecentTable>
            {recent.map((item) => (
              <RecentRow
                item={item}
                key={item.name}
                now={now}
                onDelete={() => setPendingDelete([item.name])}
                onOpen={() => setViewing(item.name)}
                trash={trash}
              />
            ))}
          </RecentTable>
        ) : null}
      </div>

      <ImageViewer
        index={viewingIndex >= 0 ? viewingIndex : null}
        items={recent}
        onDelete={(item: GalleryItem) => setPendingDelete([item.name])}
        onIndexChange={(index) =>
          setViewing(index === null ? null : (recent[index]?.name ?? null))
        }
      />
      <DeleteDialog
        names={pendingDelete}
        onCancel={() => setPendingDelete([])}
        onConfirm={confirmDelete}
      />
    </section>
  );
}

const SKELETON_ROWS = [
  { id: "a", nameWidth: "70%" },
  { id: "b", nameWidth: "55%" },
  { id: "c", nameWidth: "80%" },
  { id: "d", nameWidth: "62%" },
  { id: "e", nameWidth: "74%" },
];

function RecentTable({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-16 pl-4">{t("recent.preview")}</TableHead>
          <TableHead>{t("recent.name")}</TableHead>
          <TableHead className="w-28">{t("recent.size")}</TableHead>
          <TableHead className="w-28">{t("recent.taken")}</TableHead>
          <TableHead className="w-28 pr-4 text-right">
            {t("recent.actions")}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  );
}

function RecentSkeletonRows() {
  return SKELETON_ROWS.map((row) => (
    <TableRow className="hover:bg-transparent" key={row.id}>
      <TableCell className="pl-4">
        <Skeleton className="h-9 w-12" />
      </TableCell>
      <TableCell>
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-3.5" style={{ width: row.nameWidth }} />
          <Skeleton className="h-3 w-16" />
        </div>
      </TableCell>
      <TableCell>
        <Skeleton className="h-3 w-12" />
      </TableCell>
      <TableCell>
        <Skeleton className="h-3 w-20" />
      </TableCell>
      <TableCell className="pr-4">
        <div className="flex justify-end gap-1.5">
          <Skeleton className="size-6" />
          <Skeleton className="size-6" />
          <Skeleton className="size-6" />
        </div>
      </TableCell>
    </TableRow>
  ));
}

interface RecentRowProps {
  item: GalleryItem;
  now: number;
  onDelete: () => void;
  onOpen: () => void;
  trash: string;
}

function RecentRow({ item, now, onDelete, onOpen, trash }: RecentRowProps) {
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
        {formatRelative(item.m, now)}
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
