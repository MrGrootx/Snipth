import { describe, expect, test } from "vitest";
import { EditorStore } from "@/editor/editor-store";
import { resizeShape, shapeHandles } from "@/editor/shape-handles";
import type { Shape } from "@/editor/shapes";
import { metrics } from "@/editor/shapes";

const brush = {
  color: "#ff0000",
  curved: false,
  emoji: "👍",
  filled: false,
  size: 4,
};

const box: Shape = {
  color: "#f00",
  filled: false,
  from: { x: 100, y: 100 },
  id: "box",
  kind: "rect",
  size: 4,
  to: { x: 200, y: 160 },
};
const pen: Shape = {
  color: "#f00",
  id: "pen",
  kind: "pen",
  points: [
    { x: 0, y: 0 },
    { x: 50, y: 25 },
    { x: 100, y: 50 },
  ],
  size: 4,
};
const arrow: Shape = {
  color: "#f00",
  from: { x: 0, y: 0 },
  id: "arrow",
  kind: "arrow",
  size: 4,
  to: { x: 100, y: 0 },
  via: { x: 50, y: -30 },
};
const emoji: Shape = {
  at: { x: 300, y: 300 },
  emoji: "🎉",
  id: "emoji",
  kind: "emoji",
  size: 4,
};
const text: Shape = {
  at: { x: 10, y: 10 },
  color: "#0f0",
  id: "text",
  kind: "text",
  size: 4,
  text: "Hi",
};

describe("handles", () => {
  test("each kind gets the handles that make sense for it", () => {
    expect(shapeHandles(box)).toHaveLength(8);
    expect(shapeHandles(pen)).toHaveLength(8);
    expect(shapeHandles(arrow).map((h) => h.handle)).toEqual([
      { kind: "point", point: "from" },
      { kind: "point", point: "to" },
      { kind: "point", point: "via" },
    ]);
    expect(shapeHandles({ ...arrow, via: undefined })).toHaveLength(2);
    expect(shapeHandles(emoji)).toHaveLength(4);
    expect(shapeHandles(text).map((h) => h.handle)).toEqual([
      { corner: "se", kind: "scale" },
    ]);
  });

  test("box handles sit on the box's corners and edges", () => {
    const at = Object.fromEntries(
      shapeHandles(box).map((h) => [
        h.handle.kind === "box" ? h.handle.handle : "",
        h.at,
      ])
    );
    expect(at.nw).toEqual({ x: 100, y: 100 });
    expect(at.se).toEqual({ x: 200, y: 160 });
    expect(at.e).toEqual({ x: 200, y: 130 });
  });
});

describe("resizing", () => {
  test("dragging a box corner moves just that corner", () => {
    const resized = resizeShape(
      box,
      { handle: "se", kind: "box" },
      { x: 260, y: 200 }
    );
    expect(resized).toMatchObject({
      from: { x: 100, y: 100 },
      to: { x: 260, y: 200 },
    });
  });

  test("a box never collapses below a grabbable size", () => {
    const resized = resizeShape(
      box,
      { handle: "e", kind: "box" },
      { x: 100, y: 130 }
    );
    expect(resized.kind === "rect" && resized.to.x - resized.from.x).toBe(4);
  });

  test("freehand strokes scale to the new box", () => {
    const resized = resizeShape(
      pen,
      { handle: "se", kind: "box" },
      { x: 200, y: 100 }
    );
    expect(resized.kind === "pen" && resized.points).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 50 },
      { x: 200, y: 100 },
    ]);
  });

  test("arrow ends and the bend move on their own", () => {
    expect(
      resizeShape(arrow, { kind: "point", point: "to" }, { x: 150, y: 40 })
    ).toMatchObject({
      from: { x: 0, y: 0 },
      to: { x: 150, y: 40 },
      via: { x: 50, y: -30 },
    });
    expect(
      resizeShape(arrow, { kind: "point", point: "via" }, { x: 50, y: 60 })
    ).toMatchObject({
      via: { x: 50, y: 60 },
    });
  });

  test("emoji grow from their centre to reach the pointer", () => {
    const resized = resizeShape(
      emoji,
      { corner: "se", kind: "scale" },
      { x: 340, y: 340 }
    );
    expect(resized.kind === "emoji" && metrics.emojiSize(resized.size)).toBe(
      80
    );
  });

  test("text size follows the handle's height, within limits", () => {
    const bigger = resizeShape(
      text,
      { corner: "se", kind: "scale" },
      { x: 100, y: 60 }
    );
    expect(bigger.kind === "text" && metrics.fontSize(bigger.size)).toBe(40);
    const tiny = resizeShape(
      text,
      { corner: "se", kind: "scale" },
      { x: 20, y: 11 }
    );
    expect(tiny.size).toBe(1);
  });
});

describe("editing text", () => {
  function storeWith(...shapes: Shape[]) {
    const store = new EditorStore(brush);
    const base = store.getState().shapes;
    store.previewShapeMove("none", { x: 0, y: 0 }, base);
    for (const shape of shapes) {
      const before = store.getState().shapes;
      store.previewShape(shape.id, shape, [...before, shape]);
      store.finishShapeEdit(before);
    }
    return store;
  }

  test("re-editing keeps colour, size and position, and is one undo step", () => {
    const store = storeWith(emoji, text);
    store.editText("text");
    expect(store.getState().textDraft).toMatchObject({
      value: "Hi",
      edit: { color: "#0f0", size: 4 },
    });
    // The original is hidden while its box is open.
    expect(store.getState().shapes.map((s) => s.id)).toEqual(["emoji"]);

    store.setTextValue("Hello");
    store.commitText();
    expect(store.getState().shapes).toEqual([
      emoji,
      { ...text, text: "Hello" },
    ]);

    store.undo();
    expect(store.getState().shapes).toEqual([emoji, text]);
  });

  test("cancelling restores the original text", () => {
    const store = storeWith(text, emoji);
    store.editText("text");
    store.setTextValue("Changed");
    store.cancelText();
    expect(store.getState().shapes).toEqual([text, emoji]);
  });

  test("clearing the text deletes it; leaving it unchanged adds no undo step", () => {
    const store = storeWith(text);
    const steps = store.getState().undoStack.length;
    store.editText("text");
    store.commitText();
    expect(store.getState().undoStack).toHaveLength(steps);

    store.editText("text");
    store.setTextValue("   ");
    store.commitText();
    expect(store.getState().shapes).toEqual([]);
  });
});
