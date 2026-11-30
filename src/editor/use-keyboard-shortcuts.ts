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

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement
  );
}

/** Shortcuts used with Ctrl (Windows) or ⌘ (macOS); both work everywhere. */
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

/** Shortcuts used without a modifier. */
function plainShortcuts(
  store: EditorStore,
  actions: CaptureActions,
  view: Size
): Record<string, Shortcut> {
  const nudge = (event: KeyboardEvent) => {
    const { selection } = store.getState();
    const direction = ARROWS[event.key];
    if (selection && direction) {
      const step = event.shiftKey ? 10 : 1;
      store.setSelection(
        moveRect(
          selection,
          { x: direction.x * step, y: direction.y * step },
          view
        )
      );
    }
  };

  const shortcuts: Record<string, Shortcut> = {
    "[": () => store.adjustBrushSize(-1),
    "]": () => store.adjustBrushSize(1),
    enter: actions.copy,
    escape: actions.cancel,
  };
  for (const arrow of Object.keys(ARROWS)) {
    shortcuts[arrow.toLowerCase()] = nudge;
  }
  for (const [key, tool] of TOOL_BY_KEY) {
    shortcuts[key] = () => store.setTool(tool);
  }
  return shortcuts;
}

/** Wires the editor's keyboard shortcuts to the window. */
export function useKeyboardShortcuts(actions: CaptureActions, view: Size) {
  const store = useEditorStore();

  useEffect(() => {
    const withModifier = modifierShortcuts(store, actions, view);
    const withoutModifier = plainShortcuts(store, actions, view);

    const onKeyDown = (event: KeyboardEvent) => {
      // The text box handles its own keys (Enter, Escape, …).
      if (isTyping(event.target) || event.altKey) {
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
