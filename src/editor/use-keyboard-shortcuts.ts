import { useEffect } from "react";
import type { Size } from "@/shared/geometry";
import { moveRect } from "@/shared/geometry";
import type { EditorStore } from "./editor-store";
import { useEditorStore } from "./editor-store";
import type { ToolId } from "./tools";
import { TOOL_KEYS } from "./tools";
import type { CaptureActions } from "./use-capture-actions";

type Shortcut = (event: KeyboardEvent) => void;

const TOOL_BY_KEY = new Map(
  Object.entries(TOOL_KEYS).map(([tool, key]) => [
    key.toLowerCase(),
    tool as ToolId,
  ])
);

const ARROWS: Record<string, { x: number; y: number }> = {
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
};

function belongsToControl(target: EventTarget | null) {
  return (
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLInputElement ||
    (target instanceof Element &&
      target.closest('[data-editor-popover], [role="slider"]') !== null)
  );
}

function modifierShortcuts(
  store: EditorStore,
  actions: CaptureActions,
  view: Size
): Record<string, Shortcut> {
  return {
    a: () =>
      store.setSelection({
        height: view.height,
        width: view.width,
        x: 0,
        y: 0,
      }),
    c: actions.copy,
    p: actions.pin,
    s: actions.save,
    y: () => store.redo(),
    z: (event) => (event.shiftKey ? store.redo() : store.undo()),
  };
}

function plainShortcuts(
  store: EditorStore,
  actions: CaptureActions,
  view: Size
): Record<string, Shortcut> {
  const nudge = (event: KeyboardEvent) => {
    const { selection } = store.getState();
    const direction = ARROWS[event.key];
    if (!(selection && direction)) {
      return;
    }
    const step = event.shiftKey ? 10 : 1;
    const delta = { x: direction.x * step, y: direction.y * step };
    if (!store.nudgeSelectedShape(delta)) {
      store.setSelection(moveRect(selection, delta, view));
    }
  };

  const deleteShape = () => store.deleteSelectedShape();

  const shortcuts: Record<string, Shortcut> = {
    "[": () => store.adjustBrushSize(-1),
    "]": () => store.adjustBrushSize(1),
    backspace: deleteShape,
    delete: deleteShape,
    enter: actions.copy,
    escape: () => {
      if (store.getState().selectedShapeId) {
        store.selectShape(null);
      } else {
        actions.cancel();
      }
    },
  };
  for (const arrow of Object.keys(ARROWS)) {
    shortcuts[arrow.toLowerCase()] = nudge;
  }
  for (const [key, tool] of TOOL_BY_KEY) {
    shortcuts[key] = () => store.setTool(tool);
  }
  return shortcuts;
}

export function useKeyboardShortcuts(actions: CaptureActions, view: Size) {
  const store = useEditorStore();

  useEffect(() => {
    const withModifier = modifierShortcuts(store, actions, view);
    const withoutModifier = plainShortcuts(store, actions, view);

    const onKeyDown = (event: KeyboardEvent) => {
      if (belongsToControl(event.target) || event.altKey) {
        return;
      }
      // Mid-drag, shortcuts like undo or delete would fight the drag (which
      // re-applies its starting shapes); only Escape still cancels.
      if (store.getState().gesture !== "none" && event.key !== "Escape") {
        return;
      }

      const table =
        event.ctrlKey || event.metaKey ? withModifier : withoutModifier;
      const shortcut = table[event.key.toLowerCase()];
      if (shortcut) {
        event.preventDefault();
        shortcut(event);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [actions, store, view]);
}
