import { useEffect, useState } from "react";
import {
  cancelCapture,
  getCaptureFrame,
  revealCapture,
} from "@/actions/capture";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { CaptureFrame } from "@/shared/capture";
import type { Size } from "@/shared/geometry";
import { containsPoint } from "@/shared/geometry";
import { AnnotationCanvas } from "./components/annotation-canvas";
import { CaptureHint } from "./components/capture-hint";
import { Magnifier } from "./components/magnifier";
import { SelectionFrame } from "./components/selection-frame";
import { TextBox } from "./components/text-box";
import { Toolbar } from "./components/toolbar";
import { EditorStore, EditorStoreContext, useEditor } from "./editor-store";
import { useCaptureActions } from "./use-capture-actions";
import { useKeyboardShortcuts } from "./use-keyboard-shortcuts";
import { usePointerControls } from "./use-pointer-controls";

interface Session {
  frame: CaptureFrame;
  image: HTMLImageElement;
  store: EditorStore;
}

async function loadSession(): Promise<Session> {
  const frame = await getCaptureFrame();
  const image = new Image();
  image.src = frame.image;
  await image.decode();

  const store = new EditorStore({
    color: frame.drawColor,
    filled: false,
    size: frame.drawSize,
  });
  return { frame, image, store };
}

/** The full-screen capture overlay shown on each display. */
export function EditorView() {
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    let active = true;
    loadSession()
      .then((loaded) => {
        if (active) {
          setSession(loaded);
        }
      })
      .catch((error) => {
        console.error("Could not load the capture:", error);
        cancelCapture();
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session) {
      return;
    }
    // The screenshot is decoded and in the DOM, so the window can be shown.
    // (requestAnimationFrame would never fire here: the window is still
    // hidden, and hidden windows get no animation frames.)
    revealCapture();
  }, [session]);

  if (!session) {
    return <div className="fixed inset-0 bg-black" />;
  }

  return (
    <EditorStoreContext.Provider value={session.store}>
      <TooltipProvider delayDuration={300}>
        <Editor frame={session.frame} image={session.image} />
      </TooltipProvider>
    </EditorStoreContext.Provider>
  );
}

function readViewSize(): Size {
  return { height: window.innerHeight, width: window.innerWidth };
}

/** The overlay's size in CSS pixels, which is what pointer events report. */
function useViewSize(): Size {
  const [size, setSize] = useState(readViewSize);

  useEffect(() => {
    const onResize = () => setSize(readViewSize());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return size;
}

function Editor({
  frame,
  image,
}: {
  frame: CaptureFrame;
  image: HTMLImageElement;
}) {
  const view = useViewSize();
  const actions = useCaptureActions(image, view);
  const pointerControls = usePointerControls(view, actions.cancel);
  useKeyboardShortcuts(actions, view);
  const cursor = useCursor();

  const modKey = frame.platform === "darwin" ? "⌘" : "Ctrl";
  const pixelScale = image.naturalWidth / view.width;

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-black select-none"
      style={{ cursor }}
      {...pointerControls}
    >
      <img
        alt=""
        className="pointer-events-none absolute inset-0 size-full"
        draggable={false}
        height={view.height}
        src={frame.image}
        width={view.width}
      />
      <AnnotationCanvas image={image} view={view} />
      <SelectionFrame pixelScale={pixelScale} />
      <TextBox />
      {frame.showMagnifier ? <Magnifier image={image} view={view} /> : null}
      <CaptureHint modKey={modKey} />
      <Toolbar actions={actions} modKey={modKey} view={view} />
    </div>
  );
}

/** The cursor for the overlay background (handles set their own). */
function useCursor() {
  const tool = useEditor((state) => state.tool);
  const gesture = useEditor((state) => state.gesture);
  const overSelection = useEditor(
    (state) =>
      state.selection !== null &&
      state.pointer !== null &&
      containsPoint(state.selection, state.pointer)
  );

  if (gesture === "moving") {
    return "grabbing";
  }
  if (tool === "text" && overSelection) {
    return "text";
  }
  if (tool === "select" && overSelection && gesture === "none") {
    return "move";
  }
  return "crosshair";
}
