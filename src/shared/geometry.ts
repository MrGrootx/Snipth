export interface Point {
  x: number;
  y: number;
}

export interface Size {
  height: number;
  width: number;
}

export interface Rect extends Point, Size {}

/** The eight grab points around a selection. */
export type Handle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export const HANDLES: readonly Handle[] = [
  "nw",
  "n",
  "ne",
  "e",
  "se",
  "s",
  "sw",
  "w",
];

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

/** Builds a positive-size rectangle spanning two arbitrary corners. */
export function rectFromPoints(a: Point, b: Point): Rect {
  return {
    height: Math.abs(b.y - a.y),
    width: Math.abs(b.x - a.x),
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
  };
}

export function containsPoint(rect: Rect, point: Point) {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  );
}

export function clampPoint(point: Point, bounds: Size): Point {
  return {
    x: clamp(point.x, 0, bounds.width),
    y: clamp(point.y, 0, bounds.height),
  };
}

/** Shifts a rectangle by an offset without letting it leave the bounds. */
export function moveRect(rect: Rect, delta: Point, bounds: Size): Rect {
  return {
    ...rect,
    x: clamp(rect.x + delta.x, 0, bounds.width - rect.width),
    y: clamp(rect.y + delta.y, 0, bounds.height - rect.height),
  };
}

/**
 * Drags one edge or corner of `rect` to `point`. Dragging past the opposite
 * edge flips the rectangle instead of producing a negative size.
 */
export function resizeRect(
  rect: Rect,
  handle: Handle,
  point: Point,
  bounds: Size
): Rect {
  const target = clampPoint(point, bounds);
  let left = rect.x;
  let top = rect.y;
  let right = rect.x + rect.width;
  let bottom = rect.y + rect.height;

  if (handle.includes("w")) {
    left = target.x;
  }
  if (handle.includes("e")) {
    right = target.x;
  }
  if (handle.includes("n")) {
    top = target.y;
  }
  if (handle.includes("s")) {
    bottom = target.y;
  }

  return rectFromPoints({ x: left, y: top }, { x: right, y: bottom });
}

/** Snaps the segment `from → to` to the nearest 45° direction. */
export function snapToAngle(from: Point, to: Point): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const step = Math.PI / 4;
  const angle = Math.round(Math.atan2(dy, dx) / step) * step;

  return {
    x: from.x + Math.cos(angle) * length,
    y: from.y + Math.sin(angle) * length,
  };
}

/** Moves `to` so that `from → to` spans a square. */
export function snapToSquare(from: Point, to: Point): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const side = Math.max(Math.abs(dx), Math.abs(dy));

  return {
    x: from.x + side * Math.sign(dx || 1),
    y: from.y + side * Math.sign(dy || 1),
  };
}

export function roundRect(rect: Rect): Rect {
  return {
    height: Math.round(rect.height),
    width: Math.round(rect.width),
    x: Math.round(rect.x),
    y: Math.round(rect.y),
  };
}
