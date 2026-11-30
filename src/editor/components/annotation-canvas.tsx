import { useEffect, useRef } from "react";
import type { Size } from "@/shared/geometry";
import { useEditor } from "../editor-store";
import { drawShapes } from "../shapes";

interface AnnotationCanvasProps {
  image: HTMLImageElement;
  view: Size;
}

/** Draws the annotations over the screenshot, clipped to the selection. */
export function AnnotationCanvas({ image, view }: AnnotationCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shapes = useEditor((state) => state.shapes);
  const draft = useEditor((state) => state.draft);
  const selection = useEditor((state) => state.selection);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!(canvas && ctx)) {
      return;
    }

    // Render at device resolution so strokes stay crisp on HiDPI screens.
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
  }, [draft, image, selection, shapes, view]);

  return (
    <canvas
      className="pointer-events-none absolute inset-0"
      ref={canvasRef}
      style={{ height: view.height, width: view.width }}
    />
  );
}
