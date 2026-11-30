import { cn } from "cn";
import type { Handle } from "@/shared/geometry";
import { HANDLES } from "@/shared/geometry";
import { useEditor } from "../editor-store";

const HANDLE_POSITION: Record<Handle, string> = {
  e: "top-1/2 left-full",
  n: "top-0 left-1/2",
  ne: "top-0 left-full",
  nw: "top-0 left-0",
  s: "top-full left-1/2",
  se: "top-full left-full",
  sw: "top-full left-0",
  w: "top-1/2 left-0",
};

const HANDLE_CURSOR: Record<Handle, string> = {
  e: "cursor-ew-resize",
  n: "cursor-ns-resize",
  ne: "cursor-nesw-resize",
  nw: "cursor-nwse-resize",
  s: "cursor-ns-resize",
  se: "cursor-nwse-resize",
  sw: "cursor-nesw-resize",
  w: "cursor-ew-resize",
};

/** Dims everything outside the selection and draws its border and handles. */
export function SelectionFrame({ pixelScale }: { pixelScale: number }) {
  const selection = useEditor((state) => state.selection);
  const gesture = useEditor((state) => state.gesture);

  if (!selection) {
    return <div className="pointer-events-none absolute inset-0 bg-black/45" />;
  }

  // Handles hide while a new selection is dragged out or moved, never while
  // drawing, so annotating does not make the frame flicker.
  const showHandles = gesture !== "selecting" && gesture !== "moving";
  const width = Math.round(selection.width * pixelScale);
  const height = Math.round(selection.height * pixelScale);
  // The size badge sits above the selection, or inside it at the top edge.
  const badgeInside = selection.y < 28;

  return (
    <div
      className="outline-primary pointer-events-none absolute outline-1"
      style={{
        // A huge spread shadow is a cheap way to dim everything else.
        boxShadow: "0 0 0 100vmax rgb(0 0 0 / 0.45)",
        height: selection.height,
        left: selection.x,
        top: selection.y,
        width: selection.width,
      }}
    >
      <div
        className={cn(
          "bg-popover/90 text-popover-foreground absolute rounded-md border px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
          badgeInside ? "top-1.5 left-1.5" : "-top-7 left-0"
        )}
      >
        {width} × {height}
      </div>

      {showHandles
        ? HANDLES.map((handle) => (
            <div
              className={cn(
                "border-background pointer-events-auto absolute size-2.5 -translate-1/2 rounded-full border-2 bg-white shadow",
                HANDLE_POSITION[handle],
                HANDLE_CURSOR[handle]
              )}
              data-handle={handle}
              key={handle}
            />
          ))
        : null}
    </div>
  );
}
