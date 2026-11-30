import { useEffect, useRef, useState } from "react";
import type { Size } from "@/shared/geometry";
import { useEditor } from "../editor-store";

const CANVAS_SIZE = 120;
const ZOOM = 8;
/** Screenshot pixels shown across; odd, so the cursor's pixel is centred. */
const SOURCE_PIXELS = CANVAS_SIZE / ZOOM;
const OFFSET = 24;
const FOOTER_HEIGHT = 26;

function toHex(red: number, green: number, blue: number) {
  return `#${[red, green, blue]
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")}`;
}

interface MagnifierProps {
  image: HTMLImageElement;
  view: Size;
}

/**
 * A zoomed view under the cursor for pixel-precise selections, showing the
 * cursor position (in real pixels) and the color beneath it.
 */
export function Magnifier({ image, view }: MagnifierProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointer = useEditor((state) => state.pointer);
  const gesture = useEditor((state) => state.gesture);
  const hasSelection = useEditor((state) => state.selection !== null);
  const [color, setColor] = useState("#000000");

  const visible =
    pointer !== null &&
    (gesture === "selecting" ||
      gesture === "resizing" ||
      (!hasSelection && gesture === "none"));
  const scale = image.naturalWidth / view.width;

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d", {
      willReadFrequently: true,
    });
    if (!(visible && pointer && ctx)) {
      return;
    }

    const half = Math.floor(SOURCE_PIXELS / 2);
    const centerX = Math.floor(pointer.x * scale);
    const centerY = Math.floor(pointer.y * scale);

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    ctx.drawImage(
      image,
      centerX - half,
      centerY - half,
      SOURCE_PIXELS,
      SOURCE_PIXELS,
      0,
      0,
      CANVAS_SIZE,
      CANVAS_SIZE
    );

    const middle = half * ZOOM;
    const [red, green, blue] = ctx.getImageData(
      middle + ZOOM / 2,
      middle + ZOOM / 2,
      1,
      1
    ).data;
    setColor(toHex(red, green, blue));

    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    ctx.lineWidth = 1;
    ctx.strokeRect(middle + 0.5, middle + 0.5, ZOOM - 1, ZOOM - 1);
  }, [image, pointer, scale, visible]);

  if (!(visible && pointer)) {
    return null;
  }

  const panelHeight = CANVAS_SIZE + FOOTER_HEIGHT;
  const flipX = pointer.x + OFFSET + CANVAS_SIZE > view.width;
  const flipY = pointer.y + OFFSET + panelHeight > view.height;

  return (
    <div
      className="bg-popover/95 pointer-events-none absolute overflow-hidden rounded-xl border shadow-2xl"
      style={{
        left: flipX ? pointer.x - OFFSET - CANVAS_SIZE : pointer.x + OFFSET,
        top: flipY ? pointer.y - OFFSET - panelHeight : pointer.y + OFFSET,
        width: CANVAS_SIZE,
      }}
    >
      <canvas
        className="block"
        height={CANVAS_SIZE}
        ref={canvasRef}
        width={CANVAS_SIZE}
      />
      <div
        className="text-muted-foreground flex items-center justify-between px-2 font-mono text-[10px] tabular-nums"
        style={{ height: FOOTER_HEIGHT }}
      >
        <span>
          {Math.round(pointer.x * scale)}, {Math.round(pointer.y * scale)}
        </span>
        <span className="flex items-center gap-1">
          <span
            className="size-2 rounded-sm border"
            style={{ background: color }}
          />
          {color}
        </span>
      </div>
    </div>
  );
}
