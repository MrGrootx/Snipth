import type { Point } from "@/shared/geometry";
import { rectFromPoints } from "@/shared/geometry";

/**
 * Annotations are plain data in overlay (DIP) coordinates. The same data is
 * drawn twice: live on screen, and scaled up to physical pixels on export.
 */
interface Painted {
  color: string;
  id: string;
  /** The brush size the user picked; each kind derives its own metrics. */
  size: number;
}

export interface FreehandShape extends Painted {
  kind: "pen" | "marker";
  points: Point[];
}

export interface SegmentShape extends Painted {
  from: Point;
  kind: "line" | "arrow";
  to: Point;
}

export interface BoxShape extends Painted {
  filled: boolean;
  from: Point;
  kind: "rect" | "ellipse";
  to: Point;
}

export interface TextShape extends Painted {
  at: Point;
  kind: "text";
  text: string;
}

export interface CounterShape extends Painted {
  at: Point;
  kind: "counter";
  value: number;
}

export interface PixelateShape {
  from: Point;
  id: string;
  kind: "pixelate";
  size: number;
  to: Point;
}

export type Shape =
  | BoxShape
  | CounterShape
  | FreehandShape
  | PixelateShape
  | SegmentShape
  | TextShape;

/** Where pixelation reads pixels from: the screenshot and its pixels-per-DIP. */
export interface PixelSource {
  image: CanvasImageSource;
  scale: number;
}

export const TEXT_FONT_FAMILY =
  '"Geist Variable", "Segoe UI", -apple-system, system-ui, sans-serif';
export const TEXT_LINE_HEIGHT = 1.25;

export const metrics = {
  counterRadius: (size: number) => 10 + size * 1.5,
  fontSize: (size: number) => 12 + size * 2,
  markerWidth: (size: number) => 8 + size * 3,
  pixelBlock: (size: number) => 4 + size * 1.5,
};

export function textFont(size: number) {
  return `600 ${metrics.fontSize(size)}px ${TEXT_FONT_FAMILY}`;
}

export function drawShapes(
  ctx: CanvasRenderingContext2D,
  shapes: readonly Shape[],
  source: PixelSource
) {
  for (const shape of shapes) {
    ctx.save();
    drawShape(ctx, shape, source);
    ctx.restore();
  }
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  shape: Shape,
  source: PixelSource
) {
  switch (shape.kind) {
    case "pen":
      strokePath(ctx, shape.points, shape.color, shape.size);
      break;
    case "marker":
      ctx.globalAlpha = 0.4;
      strokePath(
        ctx,
        shape.points,
        shape.color,
        metrics.markerWidth(shape.size)
      );
      break;
    case "line":
      strokePath(ctx, [shape.from, shape.to], shape.color, shape.size);
      break;
    case "arrow":
      drawArrow(ctx, shape);
      break;
    case "rect":
    case "ellipse":
      drawBox(ctx, shape);
      break;
    case "text":
      drawText(ctx, shape);
      break;
    case "counter":
      drawCounter(ctx, shape);
      break;
    case "pixelate":
      drawPixelate(ctx, shape, source);
      break;
    default:
      break;
  }
}

/** Strokes a polyline, smoothing freehand input through segment midpoints. */
function strokePath(
  ctx: CanvasRenderingContext2D,
  points: readonly Point[],
  color: string,
  width: number
) {
  const [first] = points;
  if (!first) {
    return;
  }

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (points.length === 1) {
    // A single click still leaves a visible dot.
    ctx.beginPath();
    ctx.arc(first.x, first.y, width / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < points.length - 1; i += 1) {
    const current = points[i];
    const next = points[i + 1];
    ctx.quadraticCurveTo(
      current.x,
      current.y,
      (current.x + next.x) / 2,
      (current.y + next.y) / 2
    );
  }
  const last = points.at(-1) ?? first;
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
}

function drawArrow(ctx: CanvasRenderingContext2D, shape: SegmentShape) {
  const { from, to, color, size } = shape;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length < 1) {
    return;
  }

  const headLength = Math.min(Math.max(12, size * 4), length);
  const headHalfWidth = headLength * 0.45;
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // The shaft stops inside the head so its round cap never pokes out of the tip.
  const shaftEnd = {
    x: to.x - cos * headLength * 0.8,
    y: to.y - sin * headLength * 0.8,
  };
  strokePath(ctx, [from, shaftEnd], color, size);

  const base = { x: to.x - cos * headLength, y: to.y - sin * headLength };
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(base.x - sin * headHalfWidth, base.y + cos * headHalfWidth);
  ctx.lineTo(base.x + sin * headHalfWidth, base.y - cos * headHalfWidth);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawBox(ctx: CanvasRenderingContext2D, shape: BoxShape) {
  const rect = rectFromPoints(shape.from, shape.to);
  ctx.beginPath();
  if (shape.kind === "rect") {
    ctx.rect(rect.x, rect.y, rect.width, rect.height);
  } else {
    ctx.ellipse(
      rect.x + rect.width / 2,
      rect.y + rect.height / 2,
      rect.width / 2,
      rect.height / 2,
      0,
      0,
      Math.PI * 2
    );
  }

  if (shape.filled) {
    ctx.fillStyle = shape.color;
    ctx.fill();
    return;
  }
  ctx.strokeStyle = shape.color;
  ctx.lineWidth = shape.size;
  ctx.lineJoin = "round";
  ctx.stroke();
}

function drawText(ctx: CanvasRenderingContext2D, shape: TextShape) {
  const lineHeight = metrics.fontSize(shape.size) * TEXT_LINE_HEIGHT;
  ctx.font = textFont(shape.size);
  ctx.fillStyle = shape.color;
  ctx.textBaseline = "top";

  // Matches the on-screen text box, which centres glyphs in each line box.
  const halfLeading = (lineHeight - metrics.fontSize(shape.size)) / 2;
  shape.text.split("\n").forEach((line, index) => {
    ctx.fillText(
      line,
      shape.at.x,
      shape.at.y + halfLeading + index * lineHeight
    );
  });
}

function drawCounter(ctx: CanvasRenderingContext2D, shape: CounterShape) {
  const radius = metrics.counterRadius(shape.size);
  const { x, y } = shape.at;

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = shape.color;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, radius * 0.12);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
  ctx.stroke();

  ctx.fillStyle = readableTextColor(shape.color);
  ctx.font = `700 ${Math.round(radius * 1.1)}px ${TEXT_FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(shape.value), x, y + radius * 0.05);
}

let scratch: HTMLCanvasElement | null = null;

/**
 * Pixelates by shrinking the area to one pixel per block and stretching it
 * back without smoothing. It always reads the original screenshot, so text
 * hidden this way cannot be recovered from the exported image.
 */
function drawPixelate(
  ctx: CanvasRenderingContext2D,
  shape: PixelateShape,
  source: PixelSource
) {
  const rect = rectFromPoints(shape.from, shape.to);
  if (rect.width < 1 || rect.height < 1) {
    return;
  }

  const block = metrics.pixelBlock(shape.size);
  const columns = Math.max(1, Math.ceil(rect.width / block));
  const rows = Math.max(1, Math.ceil(rect.height / block));

  scratch ??= document.createElement("canvas");
  scratch.width = columns;
  scratch.height = rows;
  const tiny = scratch.getContext("2d");
  if (!tiny) {
    return;
  }

  tiny.imageSmoothingEnabled = true;
  tiny.imageSmoothingQuality = "high";
  tiny.drawImage(
    source.image,
    rect.x * source.scale,
    rect.y * source.scale,
    rect.width * source.scale,
    rect.height * source.scale,
    0,
    0,
    columns,
    rows
  );

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    scratch,
    0,
    0,
    columns,
    rows,
    rect.x,
    rect.y,
    rect.width,
    rect.height
  );
}

/** Picks black or white, whichever contrasts better with a `#rrggbb` color. */
export function readableTextColor(hex: string) {
  const [red, green, blue] = [1, 3, 5].map((start) =>
    Number.parseInt(hex.slice(start, start + 2), 16)
  );
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
  return luminance > 0.6 ? "#111111" : "#ffffff";
}
