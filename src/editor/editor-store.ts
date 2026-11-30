import { createContext, useContext, useSyncExternalStore } from "react";
import type { Point, Rect } from "@/shared/geometry";
import { clamp } from "@/shared/geometry";
import { MAX_STROKE_SIZE, MIN_STROKE_SIZE } from "@/shared/settings";
import type { Shape } from "./shapes";
import type { Brush, ToolId } from "./tools";
import { isWorthKeeping, newShapeId } from "./tools";

/** What the user is doing with the pointer right now. */
export type Gesture = "none" | "selecting" | "moving" | "resizing" | "drawing";

export interface TextDraft {
  at: Point;
  value: string;
}

export interface EditorState {
  brush: Brush;
  /** The shape currently being drawn, not yet part of the history. */
  draft: Shape | null;
  gesture: Gesture;
  pointer: Point | null;
  redoStack: Shape[][];
  selection: Rect | null;
  shapes: Shape[];
  textDraft: TextDraft | null;
  tool: ToolId;
  undoStack: Shape[][];
}

type Listener = () => void;

const TRAILING_WHITESPACE = /\s+$/u;

/**
 * Holds the editor's state outside React so pointer moves can update it at
 * full frame rate; components subscribe to the slices they render.
 */
export class EditorStore {
  private state: EditorState;
  private readonly listeners = new Set<Listener>();

  constructor(brush: Brush) {
    this.state = {
      brush,
      draft: null,
      gesture: "none",
      pointer: null,
      redoStack: [],
      selection: null,
      shapes: [],
      textDraft: null,
      tool: "select",
      undoStack: [],
    };
  }

  getState = () => this.state;

  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setSelection(selection: Rect | null) {
    this.set({ selection });
  }

  setGesture(gesture: Gesture) {
    this.set({ gesture });
  }

  setPointer(pointer: Point | null) {
    this.set({ pointer });
  }

  setTool(tool: ToolId) {
    this.commitText();
    this.set({ tool });
  }

  setBrush(patch: Partial<Brush>) {
    this.set({ brush: { ...this.state.brush, ...patch } });
  }

  /** Grows or shrinks the brush, staying within the allowed sizes. */
  adjustBrushSize(delta: number) {
    const { size } = this.state.brush;
    const next = clamp(size + delta, MIN_STROKE_SIZE, MAX_STROKE_SIZE);
    if (next !== size) {
      this.setBrush({ size: next });
    }
  }

  beginDraft(shape: Shape) {
    this.set({ draft: shape });
  }

  updateDraft(update: (shape: Shape) => Shape) {
    const { draft } = this.state;
    if (draft) {
      this.set({ draft: update(draft) });
    }
  }

  commitDraft() {
    const { draft } = this.state;
    this.set({ draft: null });
    if (draft && isWorthKeeping(draft)) {
      this.pushShape(draft);
    }
  }

  openText(at: Point) {
    this.set({ textDraft: { at, value: "" } });
  }

  setTextValue(value: string) {
    const { textDraft } = this.state;
    if (textDraft) {
      this.set({ textDraft: { ...textDraft, value } });
    }
  }

  /** Turns the text being typed into a shape (if not empty) and closes the box. */
  commitText() {
    const { textDraft, brush } = this.state;
    if (!textDraft) {
      return;
    }

    this.set({ textDraft: null });
    const shape: Shape = {
      at: textDraft.at,
      color: brush.color,
      id: newShapeId(),
      kind: "text",
      size: brush.size,
      text: textDraft.value.replace(TRAILING_WHITESPACE, ""),
    };
    if (isWorthKeeping(shape)) {
      this.pushShape(shape);
    }
  }

  cancelText() {
    this.set({ textDraft: null });
  }

  undo() {
    const { undoStack, redoStack, shapes } = this.state;
    const previous = undoStack.at(-1);
    if (!previous) {
      return;
    }
    this.set({
      redoStack: [...redoStack, shapes],
      shapes: previous,
      undoStack: undoStack.slice(0, -1),
    });
  }

  redo() {
    const { undoStack, redoStack, shapes } = this.state;
    const next = redoStack.at(-1);
    if (!next) {
      return;
    }
    this.set({
      redoStack: redoStack.slice(0, -1),
      shapes: next,
      undoStack: [...undoStack, shapes],
    });
  }

  /** The number the next counter badge shows. */
  nextCounterValue() {
    return (
      this.state.shapes.filter((shape) => shape.kind === "counter").length + 1
    );
  }

  private pushShape(shape: Shape) {
    const { shapes, undoStack } = this.state;
    this.set({
      redoStack: [],
      shapes: [...shapes, shape],
      undoStack: [...undoStack, shapes],
    });
  }

  private set(patch: Partial<EditorState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const EditorStoreContext = createContext<EditorStore | null>(null);

export function useEditorStore() {
  const store = useContext(EditorStoreContext);
  if (!store) {
    throw new Error("useEditorStore must be used inside the editor.");
  }
  return store;
}

/**
 * Subscribes to one slice of editor state. The selector must return a value
 * already in the state (or a primitive), never a freshly built object.
 */
export function useEditor<T>(selector: (state: EditorState) => T): T {
  const store = useEditorStore();
  return useSyncExternalStore(store.subscribe, () =>
    selector(store.getState())
  );
}
