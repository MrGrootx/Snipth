import { describe, expect, test } from "vitest";
import { EditorStore } from "@/editor/editor-store";
import { extendShape, startShape } from "@/editor/tools";

const brush = {
  color: "#ff0000",
  curved: false,
  emoji: "👍",
  filled: false,
  size: 4,
};

function drawRect(store: EditorStore, size: number) {
  store.beginDraft(startShape("rect", { x: 0, y: 0 }, brush, 1));
  store.updateDraft((shape) => extendShape(shape, { x: size, y: size }, false));
  store.commitDraft();
}

describe("EditorStore", () => {
  test("keeps drawn shapes and supports undo / redo", () => {
    const store = new EditorStore(brush);
    drawRect(store, 50);
    drawRect(store, 80);
    expect(store.getState().shapes).toHaveLength(2);

    store.undo();
    expect(store.getState().shapes).toHaveLength(1);
    store.redo();
    expect(store.getState().shapes).toHaveLength(2);
  });

  test("drawing after an undo clears the redo history", () => {
    const store = new EditorStore(brush);
    drawRect(store, 50);
    store.undo();
    drawRect(store, 60);
    expect(store.getState().redoStack).toHaveLength(0);
  });

  test("drops accidental clicks that would leave an invisible shape", () => {
    const store = new EditorStore(brush);
    drawRect(store, 1);
    expect(store.getState().shapes).toHaveLength(0);
  });

  test("commits typed text and ignores empty text", () => {
    const store = new EditorStore(brush);
    store.openText({ x: 10, y: 10 });
    store.commitText();
    expect(store.getState().shapes).toHaveLength(0);

    store.openText({ x: 10, y: 10 });
    store.setTextValue("Hello  \n");
    store.commitText();
    expect(store.getState().shapes).toMatchObject([
      { kind: "text", text: "Hello" },
    ]);
  });

  test("numbers counters in order", () => {
    const store = new EditorStore(brush);
    for (let i = 0; i < 2; i += 1) {
      store.beginDraft(
        startShape(
          "counter",
          { x: i * 40, y: 0 },
          brush,
          store.nextCounterValue()
        )
      );
      store.commitDraft();
    }
    expect(
      store
        .getState()
        .shapes.map((shape) => shape.kind === "counter" && shape.value)
    ).toEqual([1, 2]);
  });

  test("keeps the brush size within bounds", () => {
    const store = new EditorStore({ ...brush, size: 1 });
    store.adjustBrushSize(-1);
    expect(store.getState().brush.size).toBe(1);
  });
});
