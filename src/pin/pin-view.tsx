import type { PointerEvent } from "react";
import { useEffect, useRef, useState } from "react";
import {
  closePin,
  getPinImage,
  movePin,
  resetPinZoom,
  showPinMenu,
  zoomPin,
} from "@/actions/pin";
import type { Point } from "@/shared/geometry";

interface DragStart {
  pointer: Point;
  window: Point;
}

/**
 * A floating, always-on-top copy of a capture.
 * Drag to move · wheel to zoom · double-click or Esc to close · right-click for more.
 */
export function PinView() {
  const [image, setImage] = useState<string | null>(null);
  const drag = useRef<DragStart | null>(null);

  useEffect(() => {
    getPinImage().then(setImage);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closePin();
      } else if (event.key === "0" && (event.ctrlKey || event.metaKey)) {
        resetPinZoom();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Moving the window ourselves (instead of a CSS drag region) keeps wheel,
  // double-click and right-click events working on every platform.
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }
    drag.current = {
      pointer: { x: event.screenX, y: event.screenY },
      window: { x: window.screenX, y: window.screenY },
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (start) {
      movePin({
        x: start.window.x + event.screenX - start.pointer.x,
        y: start.window.y + event.screenY - start.pointer.y,
      });
    }
  };

  const endDrag = () => {
    drag.current = null;
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the whole pin window is the drag surface; Esc closes it from the keyboard.
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: same as above.
    <div
      className="outline-border fixed inset-0 cursor-grab overflow-hidden bg-neutral-900 outline-1 -outline-offset-1 select-none active:cursor-grabbing"
      onContextMenu={(event) => {
        event.preventDefault();
        showPinMenu();
      }}
      onDoubleClick={() => closePin()}
      onLostPointerCapture={endDrag}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onWheel={(event) => zoomPin(event.deltaY < 0 ? 1 : -1)}
      title="Drag to move · scroll to zoom · double-click to close"
    >
      {image ? (
        <img
          alt="Pinned screenshot"
          className="pointer-events-none size-full"
          draggable={false}
          height={window.innerHeight}
          src={image}
          width={window.innerWidth}
        />
      ) : null}
    </div>
  );
}
