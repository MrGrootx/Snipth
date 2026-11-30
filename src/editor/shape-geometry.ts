import type { Point, Rect } from "@/shared/geometry";
import { containsPoint, rectFromPoints } from "@/shared/geometry";
import { controlPointThrough, distanceToSegment, quadraticAt } from "./curve";
import type { Shape, TextShape } from "./shapes";
import { metrics, TEXT_LINE_HEIGHT, textFont } from "./shapes";

const GRAB_TOLERANCE = 8;
const CURVE_SAMPLES = 32;
const FALLBACK_CHAR_WIDTH = 0.6;

let measureContext: CanvasRenderingContext2D | null | undefined;

function textWidth(line: string, size: number) {
  if (measureContext === undefined) {
    measureContext =
      typeof document === "undefined"
        ? null
        : document.createElement("canvas").getContext("2d");
  }
  if (measureContext) {
    measureContext.font = textFont(size);
    return measureContext.measureText(line).width;
  }
  return line.length * metrics.fontSize(size) * FALLBACK_CHAR_WIDTH;
}

export function textBounds(shape: TextShape): Rect {
  const lines = shape.text.split("\n");
  return {
    height: lines.length * metrics.fontSize(shape.size) * TEXT_LINE_HEIGHT,
    width: Math.max(...lines.map((line) => textWidth(line, shape.size))),
    x: shape.at.x,
    y: shape.at.y,
  };
}

/** The points a line or arrow passes through, with curves sampled. */
function segmentPath(shape: Extract<Shape, { kind: "line" | "arrow" }>) {
  if (!shape.via) {
    return [shape.from, shape.to];
  }
  const control = controlPointThrough(shape.from, shape.to, shape.via);
  return Array.from({ length: CURVE_SAMPLES + 1 }, (_, step) =>
    quadraticAt(shape.from, control, shape.to, step / CURVE_SAMPLES)
  );
}

export function pathBounds(points: readonly Point[], pad: number): Rect {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const left = Math.min(...xs) - pad;
  const top = Math.min(...ys) - pad;
  return {
    height: Math.max(...ys) + pad - top,
    width: Math.max(...xs) + pad - left,
    x: left,
    y: top,
  };
}

function padRect(rect: Rect, pad: number): Rect {
  return {
    height: rect.height + pad * 2,
    width: rect.width + pad * 2,
    x: rect.x - pad,
    y: rect.y - pad,
  };
}

function centeredSquare(center: Point, half: number): Rect {
  return {
    height: half * 2,
    width: half * 2,
    x: center.x - half,
    y: center.y - half,
  };
}

function strokeWidth(shape: Shape) {
  return shape.kind === "marker" ? metrics.markerWidth(shape.size) : shape.size;
}

/** The area a shape covers on screen, used for its selection outline. */
export function shapeBounds(shape: Shape): Rect {
  switch (shape.kind) {
    case "pen":
    case "marker":
      return pathBounds(shape.points, strokeWidth(shape) / 2);
    case "line":
    case "arrow":
      return pathBounds(segmentPath(shape), Math.max(shape.size, 6));
    case "rect":
    case "ellipse":
      return padRect(
        rectFromPoints(shape.from, shape.to),
        shape.filled ? 0 : shape.size / 2
      );
    case "pixelate":
      return rectFromPoints(shape.from, shape.to);
    case "text":
      return textBounds(shape);
    case "counter":
      return centeredSquare(shape.at, metrics.counterRadius(shape.size));
    case "emoji":
      return centeredSquare(shape.at, metrics.emojiSize(shape.size) / 2);
    default:
      throw new Error(`Unknown shape: ${shape satisfies never}`);
  }
}

function nearPath(points: readonly Point[], point: Point, reach: number) {
  if (points.length === 1 && points[0]) {
    return Math.hypot(point.x - points[0].x, point.y - points[0].y) <= reach;
  }
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b && distanceToSegment(point, a, b) <= reach) {
      return true;
    }
  }
  return false;
}

function nearEllipseEdge(rect: Rect, point: Point, reach: number) {
  const rx = rect.width / 2;
  const ry = rect.height / 2;
  if (rx < 1 || ry < 1) {
    return containsPoint(padRect(rect, reach), point);
  }
  const dx = (point.x - (rect.x + rx)) / rx;
  const dy = (point.y - (rect.y + ry)) / ry;
  // Distance from the edge, approximated by the radial offset.
  return Math.abs(Math.hypot(dx, dy) - 1) * Math.min(rx, ry) <= reach;
}

function nearRectEdge(rect: Rect, point: Point, reach: number) {
  return (
    containsPoint(padRect(rect, reach), point) &&
    !containsPoint(padRect(rect, -reach), point)
  );
}

/** Whether `point` grabs the shape. Outlines are grabbed by their stroke. */
export function hitsShape(shape: Shape, point: Point) {
  switch (shape.kind) {
    case "pen":
    case "marker":
      return nearPath(
        shape.points,
        point,
        strokeWidth(shape) / 2 + GRAB_TOLERANCE
      );
    case "line":
    case "arrow":
      return nearPath(
        segmentPath(shape),
        point,
        shape.size / 2 + GRAB_TOLERANCE
      );
    case "rect":
    case "ellipse": {
      const rect = rectFromPoints(shape.from, shape.to);
      if (shape.filled) {
        return containsPoint(rect, point);
      }
      const reach = shape.size / 2 + GRAB_TOLERANCE;
      return shape.kind === "rect"
        ? nearRectEdge(rect, point, reach)
        : nearEllipseEdge(rect, point, reach);
    }
    case "counter":
      return (
        Math.hypot(point.x - shape.at.x, point.y - shape.at.y) <=
        metrics.counterRadius(shape.size) + 2
      );
    case "pixelate":
    case "text":
    case "emoji":
      return containsPoint(padRect(shapeBounds(shape), 2), point);
    default:
      throw new Error(`Unknown shape: ${shape satisfies never}`);
  }
}

/** The top-most shape under `point` that passes `filter`, if any. */
export function shapeAt(
  shapes: readonly Shape[],
  point: Point,
  filter: (shape: Shape) => boolean = () => true
) {
  for (let i = shapes.length - 1; i >= 0; i -= 1) {
    const shape = shapes[i];
    if (shape && filter(shape) && hitsShape(shape, point)) {
      return shape;
    }
  }
  return null;
}

const shift = (point: Point, delta: Point): Point => ({
  x: point.x + delta.x,
  y: point.y + delta.y,
});

/** The same shape moved by `delta`. */
export function translateShape(shape: Shape, delta: Point): Shape {
  switch (shape.kind) {
    case "pen":
    case "marker":
      return {
        ...shape,
        points: shape.points.map((point) => shift(point, delta)),
      };
    case "line":
    case "arrow":
      return {
        ...shape,
        from: shift(shape.from, delta),
        to: shift(shape.to, delta),
        via: shape.via ? shift(shape.via, delta) : undefined,
      };
    case "rect":
    case "ellipse":
    case "pixelate":
      return {
        ...shape,
        from: shift(shape.from, delta),
        to: shift(shape.to, delta),
      };
    case "text":
    case "counter":
    case "emoji":
      return { ...shape, at: shift(shape.at, delta) };
    default:
      throw new Error(`Unknown shape: ${shape satisfies never}`);
  }
}
