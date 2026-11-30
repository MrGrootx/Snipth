import type { Handle, Point, Rect } from "@/shared/geometry";
import { HANDLES, rectFromPoints, resizeRect } from "@/shared/geometry";
import { pathBounds, shapeBounds, textBounds } from "./shape-geometry";
import type { Shape } from "./shapes";
import { TEXT_LINE_HEIGHT } from "./shapes";

export type ShapeHandle =
  | { handle: Handle; kind: "box" }
  | { kind: "point"; point: "from" | "to" | "via" }
  | { corner: "ne" | "nw" | "se" | "sw"; kind: "scale" };

export interface PlacedHandle {
  at: Point;
  handle: ShapeHandle;
}

const MIN_SIZE = 1;
const MAX_SIZE = 60;
const MIN_BOX = 4;
const UNBOUNDED = {
  height: Number.POSITIVE_INFINITY,
  width: Number.POSITIVE_INFINITY,
};

const clampSize = (size: number) =>
  Math.min(MAX_SIZE, Math.max(MIN_SIZE, size));

function editBox(shape: Shape): Rect | null {
  switch (shape.kind) {
    case "rect":
    case "ellipse":
    case "pixelate":
      return rectFromPoints(shape.from, shape.to);
    case "pen":
    case "marker":
      return pathBounds(shape.points, 0);
    default:
      return null;
  }
}

function along(handle: Handle, start: string, end: string) {
  if (handle.includes(start)) {
    return 0;
  }
  return handle.includes(end) ? 1 : 0.5;
}

function handlePoint(rect: Rect, handle: Handle): Point {
  return {
    x: rect.x + rect.width * along(handle, "w", "e"),
    y: rect.y + rect.height * along(handle, "n", "s"),
  };
}

const CORNERS = ["nw", "ne", "se", "sw"] as const;

export function shapeHandles(shape: Shape): PlacedHandle[] {
  const box = editBox(shape);
  if (box) {
    return HANDLES.map((handle) => ({
      at: handlePoint(box, handle),
      handle: { handle, kind: "box" },
    }));
  }
  switch (shape.kind) {
    case "line":
    case "arrow": {
      const ends: PlacedHandle[] = [
        { at: shape.from, handle: { kind: "point", point: "from" } },
        { at: shape.to, handle: { kind: "point", point: "to" } },
      ];
      return shape.via
        ? [...ends, { at: shape.via, handle: { kind: "point", point: "via" } }]
        : ends;
    }
    case "text":
      return [
        {
          at: handlePoint(textBounds(shape), "se"),
          handle: { corner: "se", kind: "scale" },
        },
      ];
    case "emoji":
    case "counter": {
      const bounds = shapeBounds(shape);
      return CORNERS.map((corner) => ({
        at: handlePoint(bounds, corner),
        handle: { corner, kind: "scale" },
      }));
    }
    default:
      return [];
  }
}

function fitToBox(shape: Shape, from: Rect, to: Rect): Shape {
  switch (shape.kind) {
    case "rect":
    case "ellipse":
    case "pixelate":
      return {
        ...shape,
        from: { x: to.x, y: to.y },
        to: { x: to.x + to.width, y: to.y + to.height },
      };
    case "pen":
    case "marker": {
      const scaleX = from.width > 0 ? to.width / from.width : 1;
      const scaleY = from.height > 0 ? to.height / from.height : 1;
      return {
        ...shape,
        points: shape.points.map((point) => ({
          x: to.x + (point.x - from.x) * scaleX,
          y: to.y + (point.y - from.y) * scaleY,
        })),
      };
    }
    default:
      return shape;
  }
}

type ScalableShape = Extract<Shape, { kind: "emoji" | "counter" | "text" }>;

function sizeReaching(shape: ScalableShape, point: Point) {
  switch (shape.kind) {
    case "emoji": {
      const half = Math.max(
        Math.abs(point.x - shape.at.x),
        Math.abs(point.y - shape.at.y)
      );
      return (half * 2 - 16) / 4;
    }
    case "counter": {
      const radius = Math.max(
        Math.abs(point.x - shape.at.x),
        Math.abs(point.y - shape.at.y)
      );
      return (radius - 10) / 1.5;
    }
    case "text": {
      const lines = shape.text.split("\n").length;
      const fontSize = (point.y - shape.at.y) / (lines * TEXT_LINE_HEIGHT);
      return (fontSize - 12) / 2;
    }
    default:
      throw new Error(`Unknown shape: ${shape satisfies never}`);
  }
}


export function resizeShape(
  shape: Shape,
  handle: ShapeHandle,
  point: Point
): Shape {
  switch (handle.kind) {
    case "box": {
      const box = editBox(shape);
      if (!box) {
        return shape;
      }
      const next = resizeRect(box, handle.handle, point, UNBOUNDED);
      const sized = {
        ...next,
        height: Math.max(MIN_BOX, next.height),
        width: Math.max(MIN_BOX, next.width),
      };
      return fitToBox(shape, box, sized);
    }
    case "point":
      if (shape.kind !== "line" && shape.kind !== "arrow") {
        return shape;
      }
      return { ...shape, [handle.point]: point };
    case "scale":
      if (
        shape.kind !== "emoji" &&
        shape.kind !== "counter" &&
        shape.kind !== "text"
      ) {
        return shape;
      }
      return { ...shape, size: clampSize(sizeReaching(shape, point)) };
    default:
      return shape;
  }
}
