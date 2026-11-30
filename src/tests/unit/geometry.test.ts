import { describe, expect, test } from "vitest";
import {
  moveRect,
  rectFromPoints,
  resizeRect,
  snapToAngle,
  snapToSquare,
} from "@/shared/geometry";

const view = { height: 600, width: 800 };

describe("rectFromPoints", () => {
  test("normalises corners given in any order", () => {
    expect(rectFromPoints({ x: 50, y: 40 }, { x: 10, y: 20 })).toEqual({
      height: 20,
      width: 40,
      x: 10,
      y: 20,
    });
  });
});

describe("moveRect", () => {
  test("keeps the rectangle inside the view", () => {
    const rect = { height: 100, width: 100, x: 650, y: 10 };
    expect(moveRect(rect, { x: 100, y: -50 }, view)).toEqual({
      ...rect,
      x: 700,
      y: 0,
    });
  });
});

describe("resizeRect", () => {
  const rect = { height: 100, width: 100, x: 100, y: 100 };

  test("moves only the dragged edge", () => {
    expect(resizeRect(rect, "e", { x: 300, y: 999 }, view)).toEqual({
      ...rect,
      width: 200,
    });
  });

  test("flips instead of producing a negative size", () => {
    expect(resizeRect(rect, "se", { x: 50, y: 60 }, view)).toEqual({
      height: 40,
      width: 50,
      x: 50,
      y: 60,
    });
  });

  test("clamps the dragged corner to the view", () => {
    expect(resizeRect(rect, "nw", { x: -40, y: -40 }, view)).toEqual({
      height: 200,
      width: 200,
      x: 0,
      y: 0,
    });
  });
});

describe("snapping", () => {
  test("snapToAngle rounds to the nearest 45°", () => {
    const end = snapToAngle({ x: 0, y: 0 }, { x: 100, y: 10 });
    expect(end.x).toBeCloseTo(Math.hypot(100, 10));
    expect(end.y).toBeCloseTo(0);
  });

  test("snapToSquare keeps the drag direction", () => {
    expect(snapToSquare({ x: 10, y: 10 }, { x: -20, y: 30 })).toEqual({
      x: -20,
      y: 40,
    });
  });
});
