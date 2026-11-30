import type { PointerEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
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


export function PinView() {
  const { t } = useTranslation();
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
      title={t("pin.hint")}
    >
      {image ? (
        <img
          alt={t("pin.imageAlt")}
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
