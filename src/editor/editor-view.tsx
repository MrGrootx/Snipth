import { useEffect, useRef, useState } from "react";
import {
  cancelCapture,
  nextOverlayEvent,
  revealCapture,
} from "@/actions/capture";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { CaptureFrame, OverlayEvent } from "@/shared/capture";
import type { Size } from "@/shared/geometry";
import { containsPoint } from "@/shared/geometry";
import { AnnotationCanvas } from "./components/annotation-canvas";
import { CaptureHint } from "./components/capture-hint";
import { Magnifier } from "./components/magnifier";
import { SelectionFrame } from "./components/selection-frame";
import { ShapeHandles } from "./components/shape-handles";
import { TextBox } from "./components/text-box";
import { Toolbar } from "./components/toolbar";
import type { EditorState } from "./editor-store";
import { EditorStore, EditorStoreContext, useEditor } from "./editor-store";
import {
  DEFAULT_EMOJI,
  loadEmojiCatalog,
  readRecentEmoji,
  warmEmojiGlyphs,
} from "./emoji";
import { EMOJI_FONT_FAMILY } from "./shapes";
import { useCaptureActions } from "./use-capture-actions";
import { useKeyboardShortcuts } from "./use-keyboard-shortcuts";
import { movableShapeAt, usePointerControls } from "./use-pointer-controls";

interface Session {
  frame: CaptureFrame;
  id: number;
  image: HTMLImageElement;
  store: EditorStore;
}

let lastSessionId = 0;

async function createSession(frame: CaptureFrame): Promise<Session> {
  const image = new Image();
  // Fast captures come from the app's own URL scheme; requesting them with CORS keeps the
  // canvases that read them (magnifier, pixelate, export) usable.
  image.crossOrigin = "anonymous";
  image.src = frame.image;
  await image.decode();

  const store = new EditorStore({
    color: frame.drawColor,
    curved: false,
    emoji: readRecentEmoji()[0] ?? DEFAULT_EMOJI,
    filled: false,
    size: frame.drawSize,
  });
  lastSessionId += 1;
  return { frame, id: lastSessionId, image, store };
}

export function EditorView() {
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    let stopWarming: () => void = () => undefined;
    const id = requestIdleCallback(async () => {
      const groups = await loadEmojiCatalog();
      stopWarming = warmEmojiGlyphs(groups, EMOJI_FONT_FAMILY);
    });
    return () => {
      cancelIdleCallback(id);
      stopWarming();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const handle = async (event: OverlayEvent) => {
      if (event.type === "end") {
        setSession(null);
        return;
      }
      try {
        setSession(await createSession(event.frame));
      } catch (error) {
        console.error("Could not load the capture:", error);
        cancelCapture();
      }
    };
    const listen = async (): Promise<void> => {
      const event = await nextOverlayEvent();
      if (active) {
        await handle(event);
        return listen();
      }
    };
    listen().catch((error) =>
      console.error("Overlay stopped listening:", error)
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session) {
      return;
    }

    revealCapture();
  }, [session]);

  if (!session) {
    return <div className="fixed inset-0 bg-black" />;
  }

  return (
    <EditorStoreContext.Provider value={session.store}>
      <TooltipProvider delayDuration={300}>
        <Editor frame={session.frame} image={session.image} key={session.id} />
      </TooltipProvider>
    </EditorStoreContext.Provider>
  );
}

function readViewSize(): Size {
  return { height: window.innerHeight, width: window.innerWidth };
}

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
      <ScreenBackdrop image={image} view={view} />
      <AnnotationCanvas image={image} view={view} />
      <SelectionFrame pixelScale={pixelScale} />
      <ShapeHandles />
      <TextBox />
      {frame.showMagnifier ? <Magnifier image={image} view={view} /> : null}
      <CaptureHint modKey={modKey} />
      <Toolbar actions={actions} modKey={modKey} view={view} />
    </div>
  );
}


function ScreenBackdrop({
  image,
  view,
}: {
  image: HTMLImageElement;
  view: Size;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!(canvas && ctx)) {
      return;
    }
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(view.width * ratio);
    canvas.height = Math.round(view.height * ratio);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  }, [image, view]);

  return (
    <canvas
      className="pointer-events-none absolute inset-0"
      ref={ref}
      style={{ height: view.height, width: view.width }}
    />
  );
}

/**
 * The overlay's cursor, as one selector returning a string, so components
 * only re-render when the cursor actually changes. The (comparatively costly)
 * annotation hit-test only runs when nothing is being dragged.
 */
function cursorFor(state: EditorState) {
  const { gesture, pointer, selection, shapes, tool } = state;
  if (gesture === "moving" || gesture === "moving-shape") {
    return "grabbing";
  }
  if (
    gesture !== "none" ||
    selection === null ||
    pointer === null ||
    !containsPoint(selection, pointer)
  ) {
    return "crosshair";
  }
  if (movableShapeAt(shapes, tool, pointer)) {
    return "move";
  }
  if (tool === "text") {
    return "text";
  }
  return tool === "select" ? "move" : "crosshair";
}

function useCursor() {
  return useEditor(cursorFor);
}
