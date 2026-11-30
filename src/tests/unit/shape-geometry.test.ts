import { describe, expect, test } from "vitest";
import { EditorStore } from "@/editor/editor-store";
import {
  hitsShape,
  shapeAt,
  shapeBounds,
  translateShape,
} from "@/editor/shape-geometry";
import type { Shape } from "@/editor/shapes";
import { movableShapeAt } from "@/editor/use-pointer-controls";

const brush = {
  color: "#ff0000",
  curved: false,
  emoji: "👍",
  filled: false,
  size: 4,
};

const outline: Shape = {
  color: "#f00",
  filled: false,
  from: { x: 100, y: 100 },
  id: "rect",
  kind: "rect",
  size: 4,
  to: { x: 200, y: 160 },
};
const emoji: Shape = {
  at: { x: 300, y: 300 },
  emoji: "🎉",
  id: "emoji",
  kind: "emoji",
  size: 4,
};
const counter: Shape = {
  at: { x: 150, y: 130 },
  color: "#f00",
  id: "one",
  kind: "counter",
  size: 4,
  value: 1,
};
const curvedArrow: Shape = {
  color: "#f00",
  from: { x: 0, y: 0 },
  id: "arrow",
  kind: "arrow",
  size: 4,
  to: { x: 200, y: 0 },
  via: { x: 100, y: -60 },
};

describe("hit testing", () => {
  test("outlined boxes are grabbed by their edge, not their middle", () => {
    expect(hitsShape(outline, { x: 101, y: 130 })).toBe(true);
    expect(hitsShape(outline, { x: 150, y: 130 })).toBe(false);
    expect(hitsShape({ ...outline, filled: true }, { x: 150, y: 130 })).toBe(
      true
    );
  });

  test("curved arrows are grabbed along the curve, not the straight chord", () => {
    expect(hitsShape(curvedArrow, { x: 100, y: -60 })).toBe(true);
    expect(hitsShape(curvedArrow, { x: 100, y: 0 })).toBe(false);
  });

  test("emoji and numbers are grabbed anywhere on them", () => {
    expect(hitsShape(emoji, { x: 310, y: 295 })).toBe(true);
    expect(hitsShape(emoji, { x: 360, y: 300 })).toBe(false);
    expect(hitsShape(counter, { x: 152, y: 128 })).toBe(true);
  });

  test("the top-most shape wins", () => {
    const filled = { ...outline, filled: true };
    expect(shapeAt([filled, counter], { x: 150, y: 130 })?.id).toBe("one");
    expect(shapeAt([counter, filled], { x: 150, y: 130 })?.id).toBe("rect");
  });

  test("stamp tools only pick up their own kind; drawing tools pick up nothing", () => {
    const shapes = [{ ...outline, filled: true }, emoji];
    expect(movableShapeAt(shapes, "emoji", { x: 300, y: 300 })?.id).toBe(
      "emoji"
    );
    expect(movableShapeAt(shapes, "emoji", { x: 150, y: 130 })).toBeNull();
    expect(movableShapeAt(shapes, "select", { x: 150, y: 130 })?.id).toBe(
      "rect"
    );
    expect(movableShapeAt(shapes, "arrow", { x: 300, y: 300 })).toBeNull();
  });
});

describe("moving", () => {
  test("every point of a shape moves, including a curve's bend", () => {
    const moved = translateShape(curvedArrow, { x: 10, y: 5 });
    expect(moved).toMatchObject({
      from: { x: 10, y: 5 },
      to: { x: 210, y: 5 },
      via: { x: 110, y: -55 },
    });
  });

  test("bounds follow the shape", () => {
    const before = shapeBounds(emoji);
    const after = shapeBounds(translateShape(emoji, { x: 20, y: -10 }));
    expect(after.x - before.x).toBe(20);
    expect(after.y - before.y).toBe(-10);
  });
});

describe("EditorStore shape editing", () => {
  function storeWith(...shapes: Shape[]) {
    const store = new EditorStore(brush);
    // Place shapes through the public API: preview + finish records history.
    for (const shape of shapes) {
      const base = store.getState().shapes;
      store.previewShapeMove(shape.id, { x: 0, y: 0 }, [...base, shape]);
      store.finishShapeEdit(base);
    }
    return store;
  }

  test("a drag is a single undo step", () => {
    const store = storeWith(emoji);
    const base = store.getState().shapes;
    store.selectShape("emoji");
    for (let step = 1; step <= 10; step += 1) {
      store.previewShapeMove("emoji", { x: step * 5, y: 0 }, base);
    }
    store.finishShapeEdit(base);
    expect(store.selectedShape()).toMatchObject({ at: { x: 350, y: 300 } });

    store.undo();
    expect(store.getState().shapes[0]).toMatchObject({
      at: { x: 300, y: 300 },
    });
  });

  test("a click that doesn't move adds no undo step", () => {
    const store = storeWith(emoji);
    const steps = store.getState().undoStack.length;
    store.finishShapeEdit(store.getState().shapes);
    expect(store.getState().undoStack).toHaveLength(steps);
  });

  test("nudging moves only the selected shape", () => {
    const store = storeWith(emoji, counter);
    expect(store.nudgeSelectedShape({ x: 1, y: 0 })).toBe(false);
    store.selectShape("one");
    expect(store.nudgeSelectedShape({ x: 10, y: 0 })).toBe(true);
    expect(
      store.getState().shapes.map((shape) => shape.id === "one" && shape)
    ).toEqual([false, expect.objectContaining({ at: { x: 160, y: 130 } })]);
  });

  test("deleting removes the selected shape and can be undone", () => {
    const store = storeWith(emoji, counter);
    store.selectShape("emoji");
    expect(store.deleteSelectedShape()).toBe(true);
    expect(store.getState().shapes.map((shape) => shape.id)).toEqual(["one"]);
    expect(store.getState().selectedShapeId).toBeNull();

    store.undo();
    expect(store.getState().shapes.map((shape) => shape.id)).toEqual([
      "emoji",
      "one",
    ]);
  });

  test("switching tools clears the selection", () => {
    const store = storeWith(emoji);
    store.selectShape("emoji");
    store.setTool("pen");
    expect(store.getState().selectedShapeId).toBeNull();
  });
});
