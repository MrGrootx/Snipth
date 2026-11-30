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
import { extendShape, startShape } from "./tools";

/** Selections smaller than this (in either direction) count as a click. */
const MIN_SELECTION = 4;
/**
 * How far the pointer must travel before a press becomes a drag. Below it,
 * a press is just a click and changes nothing on screen, so clicks never
 * make the toolbar or the selection flicker.
 */
const DRAG_THRESHOLD = 3;

type DragKind =
  | { kind: "select"; previous: Rect | null }
  | { kind: "move"; start: Rect }
  | { kind: "resize"; handle: Handle; start: Rect }
  | { kind: "draw" };

type Drag = DragKind & {
  origin: Point;
  /** Whether the pointer has moved past `DRAG_THRESHOLD` yet. */
  started: boolean;
};

const GESTURE_OF: Record<Drag["kind"], Gesture> = {
  draw: "drawing",
  move: "moving",
  resize: "resizing",
  select: "selecting",
};

function pointOf(event: PointerEvent, view: Size) {
  return clampPoint({ x: event.clientX, y: event.clientY }, view);
}

function handleUnder(target: EventTarget) {
  const element = (target as Element).closest<HTMLElement>("[data-handle]");
  return element?.dataset.handle as Handle | undefined;
}

/**
 * Decides what a left press at `point` may start. Only drawing changes state
 * right away (so a click can place a marker or a dot); everything else waits
 * for the pointer to move. Returns `null` when the press starts no drag.
 */
function planDrag(
  store: EditorStore,
  point: Point,
  handle: Handle | undefined
): DragKind | null {
  const { brush, selection, tool } = store.getState();

  if (handle && selection) {
    return { handle, kind: "resize", start: selection };
  }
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

/** Applies a drag that is under way to the store. */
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
    default:
      break;
  }
}

/**
 * Turns pointer input on the overlay into selection and drawing gestures.
 * Returns props to spread on the overlay's root element.
 */
export function usePointerControls(view: Size, onCancel: () => void) {
  const store = useEditorStore();
  const drag = useRef<Drag | null>(null);

  const begin = (event: PointerEvent<HTMLElement>) => {
    const { selection, textDraft } = store.getState();
    if (event.button === 2 && !selection) {
      // Right-click with nothing selected backs out, like Escape.
      onCancel();
      return;
    }
    if (event.button !== 0) {
      return;
    }
    // Keeps the browser from moving focus, which would close an open text box.
    event.preventDefault();

    // A click while typing just finishes the text.
    if (textDraft) {
      store.commitText();
      return;
    }

    const origin = pointOf(event, view);
    const plan = planDrag(store, origin, handleUnder(event.target));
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
    // Drawing follows the pointer from the first pixel; other gestures only
    // once they have started.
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
    onLostPointerCapture: end,
    onPointerDown: begin,
    onPointerMove: move,
    onPointerUp: end,
    onWheel: (event: WheelEvent) =>
      store.adjustBrushSize(event.deltaY < 0 ? 1 : -1),
  };
}
