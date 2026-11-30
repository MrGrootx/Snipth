import { Loader2, Search } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { TooltipButton } from "@/components/tooltip-button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { EmojiEntry, EmojiGroup } from "../emoji";
import { loadEmojiCatalog } from "../emoji";
import { EMOJI_FONT_FAMILY } from "../shapes";

interface EmojiPickerProps {
  onPick: (emoji: string) => void;
  recent: readonly string[];
}

const NO_MATCH = 3;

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

export function EmojiPicker({ onPick, recent }: EmojiPickerProps) {
  const [groups, setGroups] = useState<EmojiGroup[] | null>(null);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const sectionRefs = useRef(new Map<number, HTMLElement>());

  useEffect(() => {
    loadEmojiCatalog().then(setGroups);
  }, []);

  const results = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    if (!(groups && needle)) {
      return null;
    }
    return groups
      .flatMap((group) => group.emojis)
      .map((entry) => ({ entry, rank: matchRank(entry, needle) }))
      .filter(({ rank }) => rank < NO_MATCH)
      .sort((a, b) => a.rank - b.rank)
      .map(({ entry }) => entry);
  }, [groups, deferredQuery]);

  if (!groups) {
    return (
      <div className="text-muted-foreground flex h-72 items-center justify-center gap-2">
        <Loader2 className="size-4 animate-spin" />
        Loading emoji…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
        <Input
          aria-label="Search emoji"
          autoFocus
          className="h-8 pl-8"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search emoji…"
          value={query}
        />
      </div>

      {results ? null : (
        <div className="flex justify-between">
          {groups.map((group) => (
            <TooltipButton
              className="text-base leading-none"
              key={group.id}
              onClick={() =>
                sectionRefs.current
                  .get(group.id)
                  ?.scrollIntoView({ block: "start" })
              }
              size="icon"
              style={{ fontFamily: EMOJI_FONT_FAMILY }}
              tooltip={group.name}
              variant="ghost"
            >
              {group.emojis[0]?.emoji}
            </TooltipButton>
          ))}
        </div>
      )}

      <ScrollArea className="h-64 [&_[data-slot=scroll-area-viewport]>div]:block!">
        {results ? (
          <EmojiSection
            emojis={results}
            emptyText="No emoji found."
            onPick={onPick}
            title={`Results for “${deferredQuery.trim()}”`}
          />
        ) : (
          <>
            {recent.length > 0 ? (
              <EmojiSection
                emojis={recent.map((emoji) => ({
                  emoji,
                  keywords: "",
                  label: emoji,
                }))}
                onPick={onPick}
                title="Recently used"
              />
            ) : null}
            {groups.map((group) => (
              <EmojiSection
                emojis={group.emojis}
                key={group.id}
                onPick={onPick}
                ref={(element) => {
                  if (element) {
                    sectionRefs.current.set(group.id, element);
                  }
                }}
                title={group.name}
              />
            ))}
          </>
        )}
      </ScrollArea>
    </div>
  );
}

interface EmojiSectionProps {
  emojis: readonly EmojiEntry[];
  emptyText?: string;
  onPick: (emoji: string) => void;
  ref?: (element: HTMLElement | null) => void;
  title: string;
}

function EmojiSection({
  emojis,
  emptyText,
  onPick,
  ref,
  title,
}: EmojiSectionProps) {
  return (
    <section
      className="pr-2.5 pb-2"
      ref={ref}
      style={{ containIntrinsicSize: "auto 320px", contentVisibility: "auto" }}
    >
      <h3 className="bg-popover text-muted-foreground sticky top-0 z-10 py-1 text-[11px] font-medium">
        {title}
      </h3>
      {emojis.length === 0 && emptyText ? (
        <p className="text-muted-foreground py-6 text-center">{emptyText}</p>
      ) : (
        <div className="grid grid-cols-8 gap-0.5">
          {emojis.map((entry) => (
            <button
              aria-label={entry.label}
              className="hover:bg-muted focus-visible:ring-ring grid aspect-square place-items-center rounded-md text-xl leading-none outline-none focus-visible:ring-2"
              key={entry.emoji}
              onClick={() => onPick(entry.emoji)}
              style={{ fontFamily: EMOJI_FONT_FAMILY }}
              title={entry.label}
              type="button"
            >
              {entry.emoji}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
