import { Kbd } from "@/components/ui/kbd";
import { useEditor } from "../editor-store";

/** Guidance shown until the user starts selecting. */
export function CaptureHint({ modKey }: { modKey: string }) {
  const visible = useEditor(
    (state) => state.selection === null && state.gesture === "none"
  );
  if (!visible) {
    return null;
  }

  return (
    <div className="bg-popover/95 text-popover-foreground pointer-events-none absolute top-8 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full border px-4 py-2 text-sm whitespace-nowrap shadow-xl">
      <span>Drag to select an area</span>
      <span className="text-muted-foreground">·</span>
      <span className="flex items-center gap-1">
        <Kbd>{modKey}</Kbd>
        <Kbd>A</Kbd>
        <span className="ml-1">whole screen</span>
      </span>
      <span className="text-muted-foreground">·</span>
      <span className="flex items-center gap-1">
        <Kbd>Esc</Kbd>
        <span className="ml-1">cancel</span>
      </span>
    </div>
  );
}
