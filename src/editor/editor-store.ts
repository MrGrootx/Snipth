import { createContext, useContext, useSyncExternalStore } from "react";
import type { Point, Rect } from "@/shared/geometry";
import { clamp } from "@/shared/geometry";
import { MAX_STROKE_SIZE, MIN_STROKE_SIZE } from "@/shared/settings";
import { translateShape } from "./shape-geometry";
import type { Shape } from "./shapes";
import type { Brush, ToolId } from "./tools";
import { finalizeShape, isWorthKeeping, newShapeId } from "./tools";

export type Gesture =
  | "none"
  | "selecting"
  | "moving"
  | "resizing"
  | "drawing"
  | "moving-shape"
  | "resizing-shape";

export interface TextEdit {
  base: Shape[];
  color: string;
  id: string;
  index: number;
  size: number;
}

export interface TextDraft {
  at: Point;
  edit?: TextEdit;
  value: string;
}

export interface EditorState {
  brush: Brush;
  draft: Shape | null;
  gesture: Gesture;
  pointer: Point | null;
  redoStack: Shape[][];
  selectedShapeId: string | null;
  selection: Rect | null;
  shapes: Shape[];
  textDraft: TextDraft | null;
  tool: ToolId;
  undoStack: Shape[][];
}

type Listener = () => void;

const TRAILING_WHITESPACE = /\s+$/u;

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
      selectedShapeId: null,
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
    const current = this.state.pointer;
    if (current?.x === pointer?.x && current?.y === pointer?.y) {
      return;
    }
    this.set({ pointer });
  }

  setTool(tool: ToolId) {
    this.commitText();
    this.set({ selectedShapeId: null, tool });
  }

  selectShape(id: string | null) {
    if (id !== this.state.selectedShapeId) {
      this.set({ selectedShapeId: id });
    }
  }

  selectedShape() {
    const { selectedShapeId, shapes } = this.state;
    return shapes.find((shape) => shape.id === selectedShapeId) ?? null;
  }

  previewShape(id: string, next: Shape, base: Shape[]) {
    this.set({
      shapes: base.map((shape) => (shape.id === id ? next : shape)),
    });
  }

  previewShapeMove(id: string, delta: Point, base: Shape[]) {
    const shape = base.find((item) => item.id === id);
    if (shape) {
      this.previewShape(id, translateShape(shape, delta), base);
    }
  }

  finishShapeEdit(base: Shape[]) {
    const { shapes, undoStack } = this.state;
    if (shapes !== base) {
      this.set({ redoStack: [], undoStack: [...undoStack, base] });
    }
  }

  nudgeSelectedShape(delta: Point) {
    const shape = this.selectedShape();
    if (!shape) {
      return false;
    }
    const base = this.state.shapes;
    this.previewShapeMove(shape.id, delta, base);
    this.finishShapeEdit(base);
    return true;
  }

  deleteSelectedShape() {
    const { selectedShapeId, shapes, undoStack } = this.state;
    const next = shapes.filter((shape) => shape.id !== selectedShapeId);
    if (next.length === shapes.length) {
      return false;
    }
    this.set({
      redoStack: [],
      selectedShapeId: null,
      shapes: next,
      undoStack: [...undoStack, shapes],
    });
    return true;
  }

  setBrush(patch: Partial<Brush>) {
    this.set({ brush: { ...this.state.brush, ...patch } });
  }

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
      this.pushShape(finalizeShape(draft));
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

  editText(id: string) {
    this.commitText();
    const { shapes } = this.state;
    const index = shapes.findIndex((item) => item.id === id);
    const shape = shapes[index];
    if (shape?.kind !== "text") {
      return;
    }
    this.set({
      selectedShapeId: null,
      shapes: shapes.filter((item) => item.id !== id),
      textDraft: {
        at: shape.at,
        edit: { base: shapes, color: shape.color, id, index, size: shape.size },
        value: shape.text,
      },
    });
  }

  commitText() {
    const { textDraft, brush } = this.state;
    if (!textDraft) {
      return;
    }

    this.set({ textDraft: null });
    const { edit } = textDraft;
    const shape: Shape = {
      at: textDraft.at,
      color: edit?.color ?? brush.color,
      id: edit?.id ?? newShapeId(),
      kind: "text",
      size: edit?.size ?? brush.size,
      text: textDraft.value.replace(TRAILING_WHITESPACE, ""),
    };
    if (edit) {
      this.finishTextEdit(edit, shape);
    } else if (isWorthKeeping(shape)) {
      this.pushShape(shape);
    }
  }

  cancelText() {
    const edit = this.state.textDraft?.edit;
    this.set({ textDraft: null, ...(edit ? { shapes: edit.base } : {}) });
  }

  private finishTextEdit(edit: TextEdit, shape: Shape) {
    const original = edit.base[edit.index];
    if (
      original?.kind === "text" &&
      shape.kind === "text" &&
      original.text === shape.text
    ) {
      this.set({ shapes: edit.base });
      return;
    }
    const shapes = isWorthKeeping(shape)
      ? edit.base.map((item) => (item.id === edit.id ? shape : item))
      : edit.base.filter((item) => item.id !== edit.id);
    this.set({
      redoStack: [],
      shapes,
      undoStack: [...this.state.undoStack, edit.base],
    });
  }

  undo() {
    // Finish any open text first, so it can't be re-applied on top later.
    this.commitText();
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
    this.commitText();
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

  nextCounterValue() {
    return (
      this.state.shapes.filter((shape) => shape.kind === "counter").length + 1
    );
  }

  private pushShape(shape: Shape) {
    const { shapes, undoStack } = this.state;
    this.set({
      redoStack: [],
      selectedShapeId: null,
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

export function useEditor<T>(selector: (state: EditorState) => T): T {
  const store = useEditorStore();
  return useSyncExternalStore(store.subscribe, () =>
    selector(store.getState())
  );
}
