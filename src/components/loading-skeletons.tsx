import { Page } from "@/components/page";
import { Skeleton } from "@/components/ui/skeleton";

export function SettingsSkeleton() {
  const groups = [
    { id: "shortcuts", rows: ["a", "b", "c"] },
    { id: "capture", rows: ["a"] },
    { id: "output", rows: ["a", "b", "c", "d"] },
  ];

  return (
    <Page>
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-7 w-20" />
      </div>
      {groups.map((group) => (
        <section className="flex flex-col gap-2" key={group.id}>
          <Skeleton className="ml-1 h-3 w-20" />
          <div className="bg-card divide-y rounded-lg border">
            {group.rows.map((row) => (
              <div
                className="flex min-h-11 items-center justify-between gap-6 px-4 py-3"
                key={row}
              >
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-3.5 w-40" />
                  <Skeleton className="h-3 w-64" />
                </div>
                <Skeleton className="h-7 w-24" />
              </div>
            ))}
          </div>
        </section>
      ))}
    </Page>
  );
}

const GALLERY_COLUMNS = [
  { heights: ["h-40", "h-56", "h-32"], id: "a" },
  { heights: ["h-60", "h-36", "h-44"], id: "b" },
  { heights: ["h-32", "h-48", "h-52"], id: "c" },
  { heights: ["h-48", "h-40", "h-36"], id: "d" },
];

export function GallerySkeleton() {
  return (
    <div className="grid h-full grid-cols-2 gap-2.5 overflow-hidden p-5 md:grid-cols-4">
      {GALLERY_COLUMNS.map((column) => (
        <div className="flex flex-col gap-2.5" key={column.id}>
          {column.heights.map((height, index) => (
            <Skeleton
              className={`${height} w-full rounded-lg`}
              key={`${column.id}-${height}-${index.toString()}`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

const EMOJI_CELLS = Array.from({ length: 48 }, (_, cell) => `cell-${cell}`);
const EMOJI_TABS = Array.from({ length: 9 }, (_, tab) => `tab-${tab}`);

export function EmojiPickerSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-8 w-full" />
      <div className="flex justify-between">
        {EMOJI_TABS.map((tab) => (
          <Skeleton className="size-7" key={tab} />
        ))}
      </div>
      <Skeleton className="h-3 w-28" />
      <div className="grid grid-cols-8 gap-1.5">
        {EMOJI_CELLS.map((cell) => (
          <Skeleton className="aspect-square" key={cell} />
        ))}
      </div>
    </div>
  );
}
