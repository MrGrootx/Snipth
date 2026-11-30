import type { Range } from "@tanstack/react-virtual";
import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual";
import { Search } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { EmojiPickerSkeleton } from "@/components/loading-skeletons";
import { TooltipButton } from "@/components/tooltip-button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { EmojiEntry, EmojiGroup } from "../emoji";
import { loadEmojiCatalog, loadedEmojiCatalog } from "../emoji";
import { EMOJI_FONT_FAMILY } from "../shapes";

interface EmojiPickerProps {
  onPick: (emoji: string) => void;
  recent: readonly string[];
}

const COLUMNS = 8;
const HEADER_HEIGHT = 24;
const ROW_HEIGHT = 38;
const LIST_HEIGHT = 256;
const LIST_WIDTH = 300;
const NO_MATCH = 3;

type Row =
  | { kind: "header"; title: string }
  | { kind: "emojis"; emojis: readonly EmojiEntry[] }
  | { kind: "empty"; text: string };

interface Section {
  emojis: readonly EmojiEntry[];
  emptyText?: string;
  title: string;
}

function matchRank(entry: EmojiEntry, needle: string) {
  const label = entry.label.toLowerCase();
  if (label.split(" ").some((word) => word.startsWith(needle))) {
    return 0;
  }
  if (label.includes(needle)) {
    return 1;
  }
  return entry.keywords.includes(needle) ? 2 : NO_MATCH;
}

function search(groups: readonly EmojiGroup[], needle: string) {
  return groups
    .flatMap((group) => group.emojis)
    .map((entry) => ({ entry, rank: matchRank(entry, needle) }))
    .filter(({ rank }) => rank < NO_MATCH)
    .sort((a, b) => a.rank - b.rank)
    .map(({ entry }) => entry);
}

function toRows(sections: readonly Section[]) {
  const rows: Row[] = [];
  const headerIndexes: number[] = [];
  for (const section of sections) {
    headerIndexes.push(rows.length);
    rows.push({ kind: "header", title: section.title });
    if (section.emojis.length === 0 && section.emptyText) {
      rows.push({ kind: "empty", text: section.emptyText });
    }
    for (let i = 0; i < section.emojis.length; i += COLUMNS) {
      rows.push({
        emojis: section.emojis.slice(i, i + COLUMNS),
        kind: "emojis",
      });
    }
  }
  return { headerIndexes, rows };
}

export function EmojiPicker({ onPick, recent }: EmojiPickerProps) {
  const { t } = useTranslation();
  const [groups, setGroups] = useState(loadedEmojiCatalog);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    if (!groups) {
      loadEmojiCatalog().then(setGroups);
    }
  }, [groups]);

  const needle = deferredQuery.trim().toLowerCase();

  const { headerIndexes, rows, groupHeaders } = useMemo(() => {
    if (!groups) {
      return { groupHeaders: [], headerIndexes: [], rows: [] };
    }
    if (needle) {
      const results = search(groups, needle);
      return {
        groupHeaders: [],
        ...toRows([
          {
            emojis: results,
            emptyText: t("emoji.empty"),
            title: t("emoji.results", { query: deferredQuery.trim() }),
          },
        ]),
      };
    }
    const recentSection: Section[] =
      recent.length > 0
        ? [
            {
              emojis: recent.map((emoji) => ({
                emoji,
                keywords: "",
                label: emoji,
              })),
              title: t("emoji.recent"),
            },
          ]
        : [];
    const flat = toRows([
      ...recentSection,
      ...groups.map((group) => ({
        emojis: group.emojis,
        title: t(`emoji.groups.${group.slug}`),
      })),
    ]);
    return {
      ...flat,
      groupHeaders: flat.headerIndexes.slice(recentSection.length),
    };
  }, [groups, needle, deferredQuery, recent, t]);

  if (!groups) {
    return <EmojiPickerSkeleton />;
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
        <Input
          aria-label={t("emoji.searchLabel")}
          autoFocus
          className="h-8 pl-8"
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("emoji.searchPlaceholder")}
          value={query}
        />
      </div>

      <EmojiList
        groupHeaders={groupHeaders}
        groups={groups}
        headerIndexes={headerIndexes}
        key={needle}
        onPick={onPick}
        rows={rows}
        showTabs={!needle}
      />
    </div>
  );
}

interface EmojiListProps {
  groupHeaders: readonly number[];
  groups: readonly EmojiGroup[];
  headerIndexes: readonly number[];
  onPick: (emoji: string) => void;
  rows: readonly Row[];
  showTabs: boolean;
}

function EmojiList({
  groupHeaders,
  groups,
  headerIndexes,
  onPick,
  rows,
  showTabs,
}: EmojiListProps) {
  const { t } = useTranslation();
  const viewportRef = useRef<HTMLDivElement>(null);
  const headerFor = (index: number) =>
    headerIndexes.findLast((header) => header <= index) ?? 0;

  const virtualizer = useVirtualizer({
    count: rows.length,
    estimateSize: (index) =>
      rows[index]?.kind === "emojis" ? ROW_HEIGHT : HEADER_HEIGHT,
    getScrollElement: () => viewportRef.current,
    initialRect: { height: LIST_HEIGHT, width: LIST_WIDTH },
    overscan: 4,
    rangeExtractor: (range: Range) => {
      const indexes = new Set([
        headerFor(range.startIndex),
        ...defaultRangeExtractor(range),
      ]);
      return [...indexes].sort((a, b) => a - b);
    },
  });
  const activeHeader = headerFor(virtualizer.range?.startIndex ?? 0);

  return (
    <>
      {showTabs ? (
        <div className="flex justify-between">
          {groups.map((group, index) => (
            <TooltipButton
              className="text-base leading-none"
              key={group.id}
              onClick={() =>
                virtualizer.scrollToIndex(groupHeaders[index] ?? 0, {
                  align: "start",
                })
              }
              size="icon"
              style={{ fontFamily: EMOJI_FONT_FAMILY }}
              tooltip={t(`emoji.groups.${group.slug}`)}
              variant="ghost"
            >
              {group.emojis[0]?.emoji}
            </TooltipButton>
          ))}
        </div>
      ) : null}

      <ScrollArea
        className="h-64 [&_[data-slot=scroll-area-viewport]>div]:block!"
        viewportRef={viewportRef}
      >
        <div
          className="relative pr-2.5"
          data-emoji-list=""
          style={{
            fontFamily: EMOJI_FONT_FAMILY,
            height: virtualizer.getTotalSize(),
          }}
        >
          {virtualizer.getVirtualItems().map((item) => {
            const row = rows[item.index];
            if (!row) {
              return null;
            }
            const sticky = activeHeader === item.index;
            const style = sticky
              ? { height: item.size, position: "sticky" as const, top: 0 }
              : { height: item.size, transform: `translateY(${item.start}px)` };
            return (
              <div
                className={sticky ? "z-10" : "absolute inset-x-0 top-0"}
                key={item.key}
                style={style}
              >
                <RowContent onPick={onPick} row={row} />
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </>
  );
}

function RowContent({
  onPick,
  row,
}: {
  onPick: (emoji: string) => void;
  row: Row;
}) {
  if (row.kind === "header") {
    return (
      <h3 className="bg-popover text-muted-foreground flex h-full items-center font-sans text-[11px] font-medium">
        {row.title}
      </h3>
    );
  }
  if (row.kind === "empty") {
    return (
      <p className="text-muted-foreground py-6 text-center font-sans">
        {row.text}
      </p>
    );
  }
  return (
    <div className="grid grid-cols-8 gap-0.5">
      {row.emojis.map((entry) => (
        <button
          aria-label={entry.label}
          className="hover:bg-muted focus-visible:ring-ring grid h-9 place-items-center rounded-md text-xl leading-none outline-none focus-visible:ring-2"
          key={entry.emoji}
          onClick={() => onPick(entry.emoji)}
          title={entry.label}
          type="button"
        >
          {entry.emoji}
        </button>
      ))}
    </div>
  );
}
