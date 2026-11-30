import { useEffect, useState } from "react";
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
      <ShapeHandles />
      <TextBox />
      {frame.showMagnifier ? <Magnifier image={image} view={view} /> : null}
      <CaptureHint modKey={modKey} />
      <Toolbar actions={actions} modKey={modKey} view={view} />
    </div>
  );
}

function useCursor() {
  const tool = useEditor((state) => state.tool);
  const gesture = useEditor((state) => state.gesture);
  const overSelection = useEditor(
    (state) =>
      state.selection !== null &&
      state.pointer !== null &&
      containsPoint(state.selection, state.pointer)
  );
  const overMovableShape = useEditor(
    (state) =>
      state.selection !== null &&
      state.pointer !== null &&
      containsPoint(state.selection, state.pointer) &&
      movableShapeAt(state.shapes, state.tool, state.pointer) !== null
  );

  if (gesture === "moving" || gesture === "moving-shape") {
    return "grabbing";
  }
  if (overMovableShape && gesture === "none") {
    return "move";
  }
  if (tool === "text" && overSelection) {
    return "text";
  }
  if (tool === "select" && overSelection && gesture === "none") {
    return "move";
  }
  return "crosshair";
}
