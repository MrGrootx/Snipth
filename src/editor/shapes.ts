import type { Point } from "@/shared/geometry";
import { rectFromPoints } from "@/shared/geometry";
import {
  controlPointThrough,
  quadraticAt,
  quadraticUntil,
  tBeforeEnd,
} from "./curve";

interface Painted {
  color: string;
  id: string;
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
  trail?: Point[];
  via?: Point;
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

export interface EmojiShape {
  at: Point;
  emoji: string;
  id: string;
  kind: "emoji";
  size: number;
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
  | EmojiShape
  | FreehandShape
  | PixelateShape
  | SegmentShape
  | TextShape;

export interface PixelSource {
  image: CanvasImageSource;
  scale: number;
}

export const TEXT_FONT_FAMILY =
  '"Geist Variable", "Segoe UI", -apple-system, system-ui, sans-serif';
export const TEXT_LINE_HEIGHT = 1.25;
export const EMOJI_FONT_FAMILY =
  '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

export const metrics = {
  counterRadius: (size: number) => 10 + size * 1.5,
  emojiSize: (size: number) => 16 + size * 4,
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
    case "arrow":
      drawSegment(ctx, shape);
      break;
    case "emoji":
      drawEmoji(ctx, shape);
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

function strokeSegment(
  ctx: CanvasRenderingContext2D,
  from: Point,
  control: Point | null,
  to: Point,
  color: string,
  width: number
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  if (control) {
    ctx.quadraticCurveTo(control.x, control.y, to.x, to.y);
  } else {
    ctx.lineTo(to.x, to.y);
  }
  ctx.stroke();
}

function fillArrowHead(
  ctx: CanvasRenderingContext2D,
  tip: Point,
  angle: number,
  length: number,
  color: string
) {
  const halfWidth = length * 0.45;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const base = { x: tip.x - cos * length, y: tip.y - sin * length };

  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(base.x - sin * halfWidth, base.y + cos * halfWidth);
  ctx.lineTo(base.x + sin * halfWidth, base.y - cos * halfWidth);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawSegment(ctx: CanvasRenderingContext2D, shape: SegmentShape) {
  const { color, from, size, to, via } = shape;
  const control = via ? controlPointThrough(from, to, via) : null;

  if (shape.kind === "line") {
    strokeSegment(ctx, from, control, to, color, size);
    return;
  }

  const chord = Math.hypot(to.x - from.x, to.y - from.y);
  if (chord < 1) {
    return;
  }
  const headLength = Math.min(Math.max(12, size * 4), chord);
  const shaftStop = headLength * 0.8;

  if (control) {
    const shaft = quadraticUntil(
      from,
      control,
      to,
      tBeforeEnd(from, control, to, shaftStop)
    );
    strokeSegment(ctx, from, shaft.control, shaft.end, color, size);
    const approach = quadraticAt(
      from,
      control,
      to,
      tBeforeEnd(from, control, to, headLength)
    );
    const angle = Math.atan2(to.y - approach.y, to.x - approach.x);
    fillArrowHead(ctx, to, angle, headLength, color);
    return;
  }

  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const shaftEnd = {
    x: to.x - Math.cos(angle) * shaftStop,
    y: to.y - Math.sin(angle) * shaftStop,
  };
  strokeSegment(ctx, from, null, shaftEnd, color, size);
  fillArrowHead(ctx, to, angle, headLength, color);
}

function drawEmoji(ctx: CanvasRenderingContext2D, shape: EmojiShape) {
  ctx.font = `${metrics.emojiSize(shape.size)}px ${EMOJI_FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#000";
  ctx.fillText(shape.emoji, shape.at.x, shape.at.y);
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

interface PixelCache {
  canvas: HTMLCanvasElement;
  image: CanvasImageSource;
  scale: number;
}


const pixelCache = new WeakMap<PixelateShape, PixelCache>();

function pixelsFor(
  shape: PixelateShape,
  rect: { height: number; width: number; x: number; y: number },
  source: PixelSource
) {
  const cached = pixelCache.get(shape);
  if (
    cached &&
    cached.image === source.image &&
    cached.scale === source.scale
  ) {
    return cached.canvas;
  }

  const block = metrics.pixelBlock(shape.size);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(rect.width / block));
  canvas.height = Math.max(1, Math.ceil(rect.height / block));
  const tiny = canvas.getContext("2d");
  if (!tiny) {
    return null;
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
    canvas.width,
    canvas.height
  );
  pixelCache.set(shape, { canvas, image: source.image, scale: source.scale });
  return canvas;
}

function drawPixelate(
  ctx: CanvasRenderingContext2D,
  shape: PixelateShape,
  source: PixelSource
) {
  const rect = rectFromPoints(shape.from, shape.to);
  if (rect.width < 1 || rect.height < 1) {
    return;
  }
  const pixels = pixelsFor(shape, rect, source);
  if (!pixels) {
    return;
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    pixels,
    0,
    0,
    pixels.width,
    pixels.height,
    rect.x,
    rect.y,
    rect.width,
    rect.height
  );
}

export function readableTextColor(hex: string) {
  const [red, green, blue] = [1, 3, 5].map((start) =>
    Number.parseInt(hex.slice(start, start + 2), 16)
  );
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
  return luminance > 0.6 ? "#111111" : "#ffffff";
}
