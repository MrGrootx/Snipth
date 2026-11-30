import { useEffect, useRef } from "react";
import type { Rect, Size } from "@/shared/geometry";
import { useEditor } from "../editor-store";
import { shapeBounds } from "../shape-geometry";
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

interface AnnotationCanvasProps {
  image: HTMLImageElement;
  view: Size;
}

export function AnnotationCanvas({ image, view }: AnnotationCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shapes = useEditor((state) => state.shapes);
  const draft = useEditor((state) => state.draft);
  const selection = useEditor((state) => state.selection);
  const selectedShapeId = useEditor((state) => state.selectedShapeId);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!(canvas && ctx)) {
      return;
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
    if (!selection) {
      return;
    }

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(selection.x, selection.y, selection.width, selection.height);
    ctx.clip();
    const source = { image, scale: image.naturalWidth / view.width };
    drawShapes(ctx, draft ? [...shapes, draft] : shapes, source);
    ctx.restore();

    const selected = shapes.find((shape) => shape.id === selectedShapeId);
    if (selected) {
      drawSelectionOutline(ctx, shapeBounds(selected));
    }
  }, [draft, image, selectedShapeId, selection, shapes, view]);

  return (
    <canvas
      className="pointer-events-none absolute inset-0"
      ref={canvasRef}
      style={{ height: view.height, width: view.width }}
    />
  );
}
