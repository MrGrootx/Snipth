import type { Point } from "@/shared/geometry";
import { snapToAngle, snapToSquare } from "@/shared/geometry";
import type { Shape } from "./shapes";

export type ToolId =
  | "select"
  | "pen"
  | "marker"
  | "line"
  | "arrow"
  | "rect"
  | "ellipse"
  | "text"
  | "counter"
  | "pixelate";

/** Tools that create a shape by pressing and dragging. */
export type DragToolId = Exclude<ToolId, "select" | "text">;

export interface Brush {
  color: string;
  filled: boolean;
  size: number;
}

/** Single-key shortcuts, shown in tooltips and handled by the editor. */
export const TOOL_KEYS: Record<ToolId, string> = {
  arrow: "A",
  counter: "N",
  ellipse: "E",
  line: "L",
  marker: "M",
  pen: "P",
  pixelate: "B",
  rect: "R",
  select: "V",
  text: "T",
};

export const TOOL_ORDER: readonly ToolId[] = [
  "select",
  "pen",
  "marker",
  "line",
  "arrow",
  "rect",
  "ellipse",
  "text",
  "counter",
  "pixelate",
];

/** Tools for which the "filled" toggle means something. */
export function supportsFill(tool: ToolId) {
  return tool === "rect" || tool === "ellipse";
}

/** Shapes that ignore the color (only pixelate today). */
export function usesColor(tool: ToolId) {
  return tool !== "select" && tool !== "pixelate";
}

let lastId = 0;
export function newShapeId() {
  lastId += 1;
  return `shape-${lastId}`;
}

export function startShape(
  tool: DragToolId,
  at: Point,
  brush: Brush,
  nextCounter: number
): Shape {
  const base = { color: brush.color, id: newShapeId(), size: brush.size };

  switch (tool) {
    case "pen":
    case "marker":
      return { ...base, kind: tool, points: [at] };
    case "line":
    case "arrow":
      return { ...base, from: at, kind: tool, to: at };
    case "rect":
    case "ellipse":
      return { ...base, filled: brush.filled, from: at, kind: tool, to: at };
    case "counter":
      return { ...base, at, kind: "counter", value: nextCounter };
    case "pixelate":
      return {
        from: at,
        id: base.id,
        kind: "pixelate",
        size: brush.size,
        to: at,
      };
    default:
      throw new Error(`Unknown tool: ${tool satisfies never}`);
  }
}

/**
 * Updates a shape being drawn as the pointer moves. `constrain` (Shift held)
 * snaps lines to 45° steps and boxes to squares / circles.
 */
export function extendShape(
  shape: Shape,
  to: Point,
  constrain: boolean
): Shape {
  switch (shape.kind) {
    case "pen":
    case "marker": {
      const last = shape.points.at(-1);
      // Skip sub-pixel jitter to keep freehand paths light.
      if (last && Math.hypot(to.x - last.x, to.y - last.y) < 1.5) {
        return shape;
      }
      return { ...shape, points: [...shape.points, to] };
    }
    case "line":
    case "arrow":
      return { ...shape, to: constrain ? snapToAngle(shape.from, to) : to };
    case "rect":
    case "ellipse":
    case "pixelate":
      return { ...shape, to: constrain ? snapToSquare(shape.from, to) : to };
    case "counter":
      // Dragging a fresh counter places it precisely.
      return { ...shape, at: to };
    default:
      return shape;
  }
}

/** Filters out accidental clicks that would leave an invisible shape. */
export function isWorthKeeping(shape: Shape) {
  switch (shape.kind) {
    case "line":
    case "arrow":
      return (
        Math.hypot(shape.to.x - shape.from.x, shape.to.y - shape.from.y) >= 3
      );
    case "rect":
    case "ellipse":
    case "pixelate":
      return (
        Math.abs(shape.to.x - shape.from.x) >= 3 &&
        Math.abs(shape.to.y - shape.from.y) >= 3
      );
    case "text":
      return shape.text.trim().length > 0;
    default:
      return true;
  }
}
