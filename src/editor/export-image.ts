import type { Rect, Size } from "@/shared/geometry";
import type { Shape } from "./shapes";
import { drawShapes } from "./shapes";

/**
 * Renders the selected area with its annotations at the screenshot's native
 * resolution and returns it as a PNG data URL.
 */
export async function exportSelection(options: {
  image: HTMLImageElement;
  selection: Rect;
  shapes: readonly Shape[];
  view: Size;
}) {
  const { image, selection, shapes, view } = options;
  // Text uses a web font; make sure it is loaded before drawing it.
  await document.fonts.ready;

  const scale = image.naturalWidth / view.width;
  // Snap the crop to whole physical pixels so edges stay sharp.
  const left = Math.round(selection.x * scale);
  const top = Math.round(selection.y * scale);
  const width = Math.max(
    1,
    Math.round((selection.x + selection.width) * scale) - left
  );
  const height = Math.max(
    1,
    Math.round((selection.y + selection.height) * scale) - top
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D is not available.");
  }

  // Draw in overlay coordinates; the transform maps them to output pixels.
  ctx.setTransform(scale, 0, 0, scale, -left, -top);
  ctx.drawImage(image, 0, 0, view.width, view.height);
  drawShapes(ctx, shapes, { image, scale });

  return canvas.toDataURL("image/png");
}
