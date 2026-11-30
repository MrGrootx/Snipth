import { cn } from "cn";
import type { Handle } from "@/shared/geometry";
import { useEditor } from "../editor-store";
import type { ShapeHandle } from "../shape-handles";
import { shapeHandles } from "../shape-handles";

const RESIZE_CURSOR: Record<Handle, string> = {
  e: "cursor-ew-resize",
  n: "cursor-ns-resize",
  ne: "cursor-nesw-resize",
  nw: "cursor-nwse-resize",
  s: "cursor-ns-resize",
  se: "cursor-nwse-resize",
  sw: "cursor-nesw-resize",
  w: "cursor-ew-resize",
};

function nameOf(handle: ShapeHandle) {
  switch (handle.kind) {
    case "box":
      return handle.handle;
    case "scale":
      return handle.corner;
    default:
      return handle.point;
  }
}

function cursorFor(handle: ShapeHandle) {
  switch (handle.kind) {
    case "box":
      return RESIZE_CURSOR[handle.handle];
    case "scale":
      return RESIZE_CURSOR[handle.corner];
    default:
      return "cursor-move";
  }
}


export function ShapeHandles() {
  const shape = useEditor(
    (state) =>
      state.shapes.find((item) => item.id === state.selectedShapeId) ?? null
  );
  const gesture = useEditor((state) => state.gesture);
  const editingText = useEditor((state) => state.textDraft !== null);

  if (
    !shape ||
    editingText ||
    gesture === "selecting" ||
    gesture === "moving"
  ) {
    return null;
  }

  return shapeHandles(shape).map((placed, index) => (
    <div
      className={cn(
        "border-background absolute size-2.5 -translate-1/2 rounded-[3px] border-2 bg-white shadow",
        cursorFor(placed.handle)
      )}
      data-shape-handle={index}
      key={nameOf(placed.handle)}
      style={{ left: placed.at.x, top: placed.at.y }}
    />
  ));
}
