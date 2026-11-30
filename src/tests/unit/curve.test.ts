import { describe, expect, test } from "vitest";
import {
  controlPointThrough,
  distanceToSegment,
  furthestFromChord,
  quadraticAt,
  quadraticUntil,
  tBeforeEnd,
} from "@/editor/curve";
import { extendShape, finalizeShape, startShape } from "@/editor/tools";

const from = { x: 0, y: 0 };
const to = { x: 100, y: 0 };

describe("curve helpers", () => {
  test("distanceToSegment measures to the closest point", () => {
    expect(distanceToSegment({ x: 50, y: 30 }, from, to)).toBe(30);
    expect(distanceToSegment({ x: 130, y: 40 }, from, to)).toBe(50);
  });

  test("furthestFromChord picks the most bent point", () => {
    const path = [
      { x: 20, y: 10 },
      { x: 50, y: 40 },
      { x: 80, y: 15 },
    ];
    expect(furthestFromChord(path, from, to)).toEqual({ x: 50, y: 40 });
  });

  test("the curve passes through its via point halfway", () => {
    const via = { x: 50, y: 40 };
    const control = controlPointThrough(from, to, via);
    const middle = quadraticAt(from, control, to, 0.5);
    expect(middle.x).toBeCloseTo(50);
    expect(middle.y).toBeCloseTo(40);
  });

  test("quadraticUntil ends exactly on the original curve", () => {
    const control = { x: 50, y: 80 };
    const part = quadraticUntil(from, control, to, 0.3);
    expect(part.end).toEqual(quadraticAt(from, control, to, 0.3));
  });

  test("tBeforeEnd stops the given distance from the tip", () => {
    const t = tBeforeEnd(from, { x: 50, y: 0 }, to, 20);
    const point = quadraticAt(from, { x: 50, y: 0 }, to, t);
    expect(100 - point.x).toBeGreaterThanOrEqual(20);
    expect(100 - point.x).toBeLessThan(25);
  });
});

describe("curved arrows", () => {
  const brush = {
    color: "#fff",
    curved: true,
    emoji: "👍",
    filled: false,
    size: 4,
  };

  test("an arc-shaped drag bends the arrow", () => {
    let shape = startShape("arrow", from, brush, 1);
    for (const point of [
      { x: 25, y: 30 },
      { x: 50, y: 40 },
      { x: 75, y: 30 },
      to,
    ]) {
      shape = extendShape(shape, point, false);
    }
    expect(shape.kind === "arrow" && shape.via).toEqual({ x: 50, y: 40 });
    // The recorded path is dropped once the arrow is committed.
    expect(finalizeShape(shape)).not.toHaveProperty("trail");
  });

  test("a straight drag stays straight", () => {
    let shape = startShape("arrow", from, brush, 1);
    shape = extendShape(shape, { x: 50, y: 2 }, false);
    shape = extendShape(shape, to, false);
    expect(shape.kind === "arrow" && shape.via).toBeUndefined();
  });

  test("emoji stamps use the chosen emoji", () => {
    const shape = startShape("emoji", from, { ...brush, emoji: "🎉" }, 1);
    expect(shape).toMatchObject({ emoji: "🎉", kind: "emoji" });
  });
});
