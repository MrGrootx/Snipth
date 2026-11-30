import type { MouseEvent, PointerEvent, WheelEvent } from "react";
import { useRef } from "react";
import type { Handle, Point, Rect, Size } from "@/shared/geometry";
import {
  clampPoint,
  containsPoint,
  moveRect,
  rectFromPoints,
  resizeRect,
} from "@/shared/geometry";
import type { EditorStore, Gesture } from "./editor-store";
import { useEditorStore } from "./editor-store";
import { shapeAt } from "./shape-geometry";
import type { ShapeHandle } from "./shape-handles";
import { resizeShape, shapeHandles } from "./shape-handles";
import type { Shape } from "./shapes";
import type { ToolId } from "./tools";
import { extendShape, startShape } from "./tools";

const MIN_SELECTION = 4;
const DRAG_THRESHOLD = 3;

type DragKind =
  | { kind: "select"; previous: Rect | null }
  | { kind: "move"; start: Rect }
  | { kind: "resize"; handle: Handle; start: Rect }
  | { kind: "draw" }
  | { base: Shape[]; id: string; kind: "move-shape" }
  | {
      base: Shape[];
      handle: ShapeHandle;
      kind: "resize-shape";
      start: Shape;
    };

type Drag = DragKind & {
  origin: Point;
  started: boolean;
};

const GESTURE_OF: Record<Drag["kind"], Gesture> = {
  draw: "drawing",
  move: "moving",
  "move-shape": "moving-shape",
  resize: "resizing",
  "resize-shape": "resizing-shape",
  select: "selecting",
};

const STAMP_TOOLS = new Set<ToolId>(["counter", "emoji", "text"]);

export function movableShapeAt(
  shapes: readonly Shape[],
  tool: ToolId,
  point: Point
) {
  if (tool === "select") {
    return shapeAt(shapes, point);
  }
  if (STAMP_TOOLS.has(tool)) {
    return shapeAt(shapes, point, (shape) => shape.kind === tool);
  }
  return null;
}

function pointOf(event: PointerEvent, view: Size) {
  return clampPoint({ x: event.clientX, y: event.clientY }, view);
}

function handleUnder(target: EventTarget) {
  const element = (target as Element).closest<HTMLElement>("[data-handle]");
  return element?.dataset.handle as Handle | undefined;
}

function shapeHandleUnder(store: EditorStore, target: EventTarget) {
  const element = (target as Element).closest<HTMLElement>(
    "[data-shape-handle]"
  );
  const shape = store.selectedShape();
  if (!(element && shape)) {
    return null;
  }
  const placed = shapeHandles(shape)[Number(element.dataset.shapeHandle)];
  return placed ? { handle: placed.handle, shape } : null;
}

const TEXT_EDIT_TOOLS = new Set<ToolId>(["select", "text"]);

function planDrag(
  store: EditorStore,
  point: Point,
  target: EventTarget
): DragKind | null {
  const { brush, selection, shapes, tool } = store.getState();

  const shapeHandle = shapeHandleUnder(store, target);
  if (shapeHandle) {
    return {
      base: shapes,
      handle: shapeHandle.handle,
      kind: "resize-shape",
      start: shapeHandle.shape,
    };
  }
  const handle = handleUnder(target);
  if (handle && selection) {
    return { handle, kind: "resize", start: selection };
  }
  const shape =
    selection && containsPoint(selection, point)
      ? movableShapeAt(shapes, tool, point)
      : null;
  if (shape) {
    store.selectShape(shape.id);
    return { base: shapes, id: shape.id, kind: "move-shape" };
  }
  store.selectShape(null);
  if (!selection || (tool === "select" && !containsPoint(selection, point))) {
    return { kind: "select", previous: selection };
  }
  if (tool === "select") {
    return { kind: "move", start: selection };
  }
  if (tool === "text") {
    store.openText(point);
    return null;
  }

  store.beginDraft(startShape(tool, point, brush, store.nextCounterValue()));
  return { kind: "draw" };
}

function applyDrag(
  store: EditorStore,
  drag: Drag,
  point: Point,
  constrain: boolean,
  view: Size
) {
  switch (drag.kind) {
    case "select":
      store.setSelection(rectFromPoints(drag.origin, point));
      break;
    case "move":
      store.setSelection(
        moveRect(
          drag.start,
          { x: point.x - drag.origin.x, y: point.y - drag.origin.y },
          view
        )
      );
      break;
    case "resize":
      store.setSelection(resizeRect(drag.start, drag.handle, point, view));
      break;
    case "draw":
      store.updateDraft((shape) => extendShape(shape, point, constrain));
      break;
    case "move-shape":
      store.previewShapeMove(
        drag.id,
        { x: point.x - drag.origin.x, y: point.y - drag.origin.y },
        drag.base
      );
      break;
    case "resize-shape":
      store.previewShape(
        drag.start.id,
        resizeShape(drag.start, drag.handle, point),
        drag.base
      );
      break;
    default:
      break;
  }
}

export function usePointerControls(view: Size, onCancel: () => void) {
  const store = useEditorStore();
  const drag = useRef<Drag | null>(null);

  const begin = (event: PointerEvent<HTMLElement>) => {
    const { selection, textDraft } = store.getState();
    if (event.button === 2 && !selection) {
      onCancel();
      return;
    }
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();

    if (textDraft) {
      store.commitText();
      return;
    }

    const origin = pointOf(event, view);
    const plan = planDrag(store, origin, event.target);
    if (plan) {
      drag.current = { ...plan, origin, started: false };
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const move = (event: PointerEvent<HTMLElement>) => {
    const point = pointOf(event, view);
    store.setPointer(point);

    const { current } = drag;
    if (!current) {
      return;
    }
    if (
      !current.started &&
      Math.hypot(point.x - current.origin.x, point.y - current.origin.y) >=
        DRAG_THRESHOLD
    ) {
      current.started = true;
      store.setGesture(GESTURE_OF[current.kind]);
    }

    if (current.started || current.kind === "draw") {
      applyDrag(store, current, point, event.shiftKey, view);
    }
  };

  const end = () => {
    const { current } = drag;
    if (!current) {
      return;
    }
    drag.current = null;

    if (current.kind === "draw") {
      store.commitDraft();
    } else if (
      current.kind === "move-shape" ||
      current.kind === "resize-shape"
    ) {
      store.finishShapeEdit(current.base);
    } else if (current.kind === "select" && current.started) {
      const { selection } = store.getState();
      const tooSmall =
        !selection ||
        selection.width < MIN_SELECTION ||
        selection.height < MIN_SELECTION;
      if (tooSmall) {
        store.setSelection(current.previous);
      }
    }
    store.setGesture("none");
  };

  return {
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
    onDoubleClick: (event: MouseEvent) => {
      const { shapes, tool } = store.getState();
      if (!TEXT_EDIT_TOOLS.has(tool)) {
        return;
      }
      const point = { x: event.clientX, y: event.clientY };
      const text = shapeAt(shapes, point, (item) => item.kind === "text");
      if (text) {
        store.editText(text.id);
      }
    },
    onLostPointerCapture: end,
    onPointerDown: begin,
    onPointerMove: move,
    onPointerUp: end,
    onWheel: (event: WheelEvent) =>
      store.adjustBrushSize(event.deltaY < 0 ? 1 : -1),
  };
}
