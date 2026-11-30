import { useEffect, useRef } from "react";
import type { Rect, Size } from "@/shared/geometry";
import { useEditor } from "../editor-store";
import { shapeBounds } from "../shape-geometry";
import type { PixelSource } from "../shapes";
import { drawShapes } from "../shapes";

const OUTLINE_GAP = 4;

function drawSelectionOutline(ctx: CanvasRenderingContext2D, bounds: Rect) {
  const x = bounds.x - OUTLINE_GAP;
  const y = bounds.y - OUTLINE_GAP;
  const width = bounds.width + OUTLINE_GAP * 2;
  const height = bounds.height + OUTLINE_GAP * 2;
  ctx.save();
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
  ctx.strokeRect(x, y, width, height);
  ctx.lineDashOffset = 4.5;
  ctx.strokeStyle = "#ffffff";
  ctx.strokeRect(x, y, width, height);
  ctx.restore();
}

function prepare(canvas: HTMLCanvasElement | null, view: Size) {
  const ctx = canvas?.getContext("2d");
  if (!(canvas && ctx)) {
    return null;
  }
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(view.width * ratio);
  const height = Math.round(view.height * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return ctx;
}

function clipTo(selection: Rect | null, view: Size) {
  if (!selection) {
    return "inset(100%)";
  }
  const right = view.width - selection.x - selection.width;
  const bottom = view.height - selection.y - selection.height;
  return `inset(${selection.y}px ${right}px ${bottom}px ${selection.x}px)`;
}

interface AnnotationCanvasProps {
  image: HTMLImageElement;
  view: Size;
}


export function AnnotationCanvas({ image, view }: AnnotationCanvasProps) {
  const shapesRef = useRef<HTMLCanvasElement>(null);
  const liveRef = useRef<HTMLCanvasElement>(null);
  const shapes = useEditor((state) => state.shapes);
  const draft = useEditor((state) => state.draft);
  const selection = useEditor((state) => state.selection);
  const selectedShapeId = useEditor((state) => state.selectedShapeId);

  useEffect(() => {
    const ctx = prepare(shapesRef.current, view);
    if (ctx) {
      const source: PixelSource = {
        image,
        scale: image.naturalWidth / view.width,
      };
      drawShapes(ctx, shapes, source);
    }
  }, [image, shapes, view]);

  useEffect(() => {
    const ctx = prepare(liveRef.current, view);
    if (!(ctx && selection)) {
      return;
    }
    if (draft) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(selection.x, selection.y, selection.width, selection.height);
      ctx.clip();
      drawShapes(ctx, [draft], {
        image,
        scale: image.naturalWidth / view.width,
      });
      ctx.restore();
    }
    const selected = shapes.find((shape) => shape.id === selectedShapeId);
    if (selected) {
      drawSelectionOutline(ctx, shapeBounds(selected));
    }
  }, [draft, image, selectedShapeId, selection, shapes, view]);

  const size = { height: view.height, width: view.width };
  return (
    <>
      <canvas
        className="pointer-events-none absolute inset-0"
        ref={shapesRef}
        style={{ ...size, clipPath: clipTo(selection, view) }}
      />
      <canvas
        className="pointer-events-none absolute inset-0"
        ref={liveRef}
        style={size}
      />
    </>
  );
}
