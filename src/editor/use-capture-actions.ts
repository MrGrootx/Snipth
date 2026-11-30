import { useRef } from "react";
import { cancelCapture, finishCapture } from "@/actions/capture";
import { updateSettings } from "@/actions/settings";
import type { CaptureAction } from "@/shared/capture";
import type { Size } from "@/shared/geometry";
import { useEditorStore } from "./editor-store";
import { exportSelection } from "./export-image";

export interface CaptureActions {
  cancel: () => void;
  copy: () => void;
  pin: () => void;
  save: () => void;
}

/** The ways a capture can end. Each runs at most once per capture. */
export function useCaptureActions(
  image: HTMLImageElement,
  view: Size
): CaptureActions {
  const store = useEditorStore();
  const finished = useRef(false);

  const finish = async (action: CaptureAction) => {
    store.commitText();
    const { brush, selection, shapes } = store.getState();
    if (!selection || finished.current) {
      return;
    }
    finished.current = true;

    try {
      const png = await exportSelection({ image, selection, shapes, view });
      await finishCapture({ action, image: png, selection });
      updateSettings({ drawColor: brush.color, drawSize: brush.size }).catch(
        (error) => console.error("Could not remember the brush:", error)
      );
    } catch (error) {
      console.error(`Could not ${action} the capture:`, error);
      finished.current = false;
    }
  };

  return {
    cancel: () => {
      finished.current = true;
      cancelCapture();
    },
    copy: () => finish("copy"),
    pin: () => finish("pin"),
    save: () => finish("save"),
  };
}
