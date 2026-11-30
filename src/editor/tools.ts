import type { Point } from "@/shared/geometry";
import { snapToAngle, snapToSquare } from "@/shared/geometry";
import { distanceToSegment, furthestFromChord } from "./curve";
import type { Shape } from "./shapes";

const MIN_BEND = 6;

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
  | "emoji"
  | "pixelate";

export type DragToolId = Exclude<ToolId, "select" | "text">;

export interface Brush {
  color: string;
  curved: boolean;
  emoji: string;
  filled: boolean;
  size: number;
}

export const TOOL_KEYS: Record<ToolId, string> = {
  arrow: "A",
  counter: "N",
  ellipse: "E",
  emoji: "J",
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
  "emoji",
  "pixelate",
];

export function supportsFill(tool: ToolId) {
  return tool === "rect" || tool === "ellipse";
}

export function supportsCurve(tool: ToolId) {
  return tool === "line" || tool === "arrow";
}

export function usesColor(tool: ToolId) {
  return tool !== "select" && tool !== "pixelate" && tool !== "emoji";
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
      return brush.curved
        ? { ...base, from: at, kind: tool, to: at, trail: [at] }
        : { ...base, from: at, kind: tool, to: at };
    case "rect":
    case "ellipse":
      return { ...base, filled: brush.filled, from: at, kind: tool, to: at };
    case "counter":
      return { ...base, at, kind: "counter", value: nextCounter };
    case "emoji":
      return {
        at,
        emoji: brush.emoji,
        id: base.id,
        kind: "emoji",
        size: brush.size,
      };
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
    case "arrow": {
      if (!shape.trail) {
        return { ...shape, to: constrain ? snapToAngle(shape.from, to) : to };
      }
      const trail = [...shape.trail, to];
      const via = furthestFromChord(trail, shape.from, to);
      const bends = via && distanceToSegment(via, shape.from, to) >= MIN_BEND;
      return { ...shape, to, trail, via: bends ? via : undefined };
    }
    case "rect":
    case "ellipse":
    case "pixelate":
      return { ...shape, to: constrain ? snapToSquare(shape.from, to) : to };
    case "counter":
    case "emoji":
      return { ...shape, at: to };
    default:
      return shape;
  }
}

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

export function finalizeShape(shape: Shape): Shape {
  if ((shape.kind === "line" || shape.kind === "arrow") && shape.trail) {
    const { trail: _trail, ...finished } = shape;
    return finished;
  }
  return shape;
}
