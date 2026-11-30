import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import {
  Check,
  Circle,
  Copy,
  Download,
  FaceSlightlySmiling,
  Grid3x3,
  Hash,
  Highlighter,
  MousePointer2,
  MoveUpRight,
  PaintBucket,
  Pencil,
  Pin,
  Redo2,
  Slash,
  Spline,
  Square,
  Type,
  Undo2,
  X,
} from "lucide-react";
import type { ComponentProps, MouseEvent, ReactNode } from "react";
import { useLayoutEffect, useRef, useState } from "react";
import { TooltipButton } from "@/components/tooltip-button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Toggle } from "@/components/ui/toggle";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { Rect, Size } from "@/shared/geometry";
import { clamp } from "@/shared/geometry";
import { MAX_STROKE_SIZE, MIN_STROKE_SIZE } from "@/shared/settings";
import { useEditor, useEditorStore } from "../editor-store";
import { readRecentEmoji, rememberEmoji } from "../emoji";
import { EMOJI_FONT_FAMILY } from "../shapes";
import type { ToolId } from "../tools";
import {
  supportsCurve,
  supportsFill,
  TOOL_KEYS,
  TOOL_ORDER,
  usesColor,
} from "../tools";
import type { CaptureActions } from "../use-capture-actions";
import { EmojiPicker } from "./emoji-picker";

const TOOL_INFO: Record<ToolId, { icon: LucideIcon; label: string }> = {
  arrow: { icon: MoveUpRight, label: "Arrow" },
  counter: { icon: Hash, label: "Numbered marker" },
  ellipse: { icon: Circle, label: "Ellipse" },
  emoji: { icon: FaceSlightlySmiling, label: "Emoji" },
  line: { icon: Slash, label: "Line" },
  marker: { icon: Highlighter, label: "Highlighter" },
  pen: { icon: Pencil, label: "Pen" },
  pixelate: { icon: Grid3x3, label: "Pixelate" },
  rect: { icon: Square, label: "Rectangle" },
  select: { icon: MousePointer2, label: "Move & resize selection" },
  text: { icon: Type, label: "Text" },
};

const SWATCHES = [
  { color: "#ef4444", name: "Red" },
  { color: "#f97316", name: "Orange" },
  { color: "#eab308", name: "Yellow" },
  { color: "#22c55e", name: "Green" },
  { color: "#3b82f6", name: "Blue" },
  { color: "#a855f7", name: "Purple" },
  { color: "#ffffff", name: "White" },
  { color: "#111111", name: "Black" },
];

const GAP = 10;

type TooltipSide = ComponentProps<typeof TooltipContent>["side"];

/**
 * Stops buttons from taking focus on click, so Enter/Space keep acting as
 * editor shortcuts and an open text box stays focused while restyling it.
 */
const keepFocus = (event: MouseEvent) => event.preventDefault();

/**
 * Places the toolbar below the selection, else above it, else inside it.
 * Tooltips open away from the selection so they never cover the capture.
 */
function placeToolbar(selection: Rect, size: Size, view: Size) {
  const below = selection.y + selection.height + GAP;
  const above = selection.y - GAP - size.height;

  let top = below;
  let tooltipSide: TooltipSide = "bottom";
  if (below + size.height > view.height - GAP) {
    tooltipSide = "top";
    top =
      above >= GAP ? above : selection.y + selection.height - GAP - size.height;
  }

  const centered = selection.x + selection.width / 2 - size.width / 2;
  return {
    left: clamp(centered, GAP, view.width - size.width - GAP),
    tooltipSide,
    top: clamp(top, GAP, view.height - size.height - GAP),
  };
}

interface ToolbarProps {
  actions: CaptureActions;
  modKey: string;
  view: Size;
}

export function Toolbar({ actions, modKey, view }: ToolbarProps) {
  const store = useEditorStore();
  const selection = useEditor((state) => state.selection);
  const gesture = useEditor((state) => state.gesture);
  const tool = useEditor((state) => state.tool);
  const canUndo = useEditor((state) => state.undoStack.length > 0);
  const canRedo = useEditor((state) => state.redoStack.length > 0);

  const panelRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>({ height: 0, width: 0 });

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) {
      return;
    }
    const measure = () =>
      setSize({ height: panel.offsetHeight, width: panel.offsetWidth });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);

  // Step aside only while the selection itself is being changed; drawing
  // leaves the toolbar alone so quick clicks (markers, dots) never flicker.
  const hidden =
    !selection ||
    gesture === "selecting" ||
    gesture === "moving" ||
    gesture === "resizing";
  const { left, top, tooltipSide } = selection
    ? placeToolbar(selection, size, view)
    : { left: 0, tooltipSide: "bottom" as const, top: 0 };

  const action = (
    tooltip: string,
    icon: LucideIcon,
    onClick: () => void,
    options: Partial<ComponentProps<typeof TooltipButton>> = {}
  ) => (
    <ToolbarButton
      icon={icon}
      onClick={onClick}
      side={tooltipSide}
      tooltip={tooltip}
      {...options}
    />
  );

  return (
    <div
      className={cn(
        "absolute flex flex-col items-center gap-1.5 transition-opacity duration-100",
        hidden && "pointer-events-none opacity-0"
      )}
      // Clicks on the toolbar must not start a new selection or shape.
      onPointerDown={(event) => event.stopPropagation()}
      ref={panelRef}
      style={{ left, top }}
    >
      <Panel>
        {TOOL_ORDER.map((id) => {
          const { icon, label } = TOOL_INFO[id];
          return (
            <ToolbarButton
              aria-pressed={tool === id}
              icon={icon}
              key={id}
              onClick={() => store.setTool(id)}
              shortcut={[TOOL_KEYS[id]]}
              side={tooltipSide}
              tooltip={label}
              variant={tool === id ? "default" : "ghost"}
            />
          );
        })}
        <PanelDivider />
        {action("Undo", Undo2, () => store.undo(), {
          disabled: !canUndo,
          shortcut: [modKey, "Z"],
        })}
        {action("Redo", Redo2, () => store.redo(), {
          disabled: !canRedo,
          shortcut: [modKey, "Shift", "Z"],
        })}
        <PanelDivider />
        {action("Pin to screen", Pin, actions.pin, {
          shortcut: [modKey, "P"],
        })}
        {action("Save", Download, actions.save, { shortcut: [modKey, "S"] })}
        {action("Copy", Copy, actions.copy, { shortcut: [modKey, "C"] })}
        <PanelDivider />
        {action("Cancel", X, actions.cancel, {
          className: "hover:bg-destructive/15 hover:text-destructive",
          shortcut: ["Esc"],
        })}
        {action("Copy and close", Check, actions.copy, {
          shortcut: ["Enter"],
          variant: "default",
        })}
      </Panel>

      {tool === "select" ? null : <BrushPanel tooltipSide={tooltipSide} />}
    </div>
  );
}

function BrushPanel({ tooltipSide }: { tooltipSide: TooltipSide }) {
  const store = useEditorStore();
  const tool = useEditor((state) => state.tool);
  const brush = useEditor((state) => state.brush);

  return (
    <Panel>
      {usesColor(tool) ? (
        <>
          {SWATCHES.map(({ color, name }) => (
            <TooltipButton
              aria-pressed={brush.color === color}
              className={cn(brush.color === color && "bg-muted")}
              key={color}
              onClick={() => store.setBrush({ color })}
              onMouseDown={keepFocus}
              side={tooltipSide}
              size="icon"
              tooltip={name}
              variant="ghost"
            >
              <span
                className={cn(
                  "border-border size-4 rounded-full border",
                  brush.color === color &&
                    "ring-ring ring-offset-popover ring-2 ring-offset-1"
                )}
                style={{ background: color }}
              />
            </TooltipButton>
          ))}
          <CustomColorPicker
            color={brush.color}
            onChange={(color) => store.setBrush({ color })}
            side={tooltipSide}
          />
          <PanelDivider />
        </>
      ) : null}

      {tool === "emoji" ? (
        <>
          <EmojiControls tooltipSide={tooltipSide} />
          <PanelDivider />
        </>
      ) : null}

      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center gap-2 px-2">
            <span className="text-muted-foreground text-xs">Size</span>
            <Slider
              aria-label="Brush size"
              className="w-24"
              max={MAX_STROKE_SIZE}
              min={MIN_STROKE_SIZE}
              onValueChange={([size]) => store.setBrush({ size })}
              step={1}
              value={[brush.size]}
            />
            <span className="w-5 text-right font-mono text-xs tabular-nums">
              {brush.size}
            </span>
          </div>
        </TooltipTrigger>
        <TooltipContent side={tooltipSide}>
          Mouse wheel or [ ] also change the size
        </TooltipContent>
      </Tooltip>

      {supportsCurve(tool) ? (
        <>
          <PanelDivider />
          <Tooltip>
            <TooltipTrigger asChild>
              <Toggle
                aria-label="Curved"
                onMouseDown={keepFocus}
                onPressedChange={(curved) => store.setBrush({ curved })}
                pressed={brush.curved}
              >
                <Spline />
                Curved
              </Toggle>
            </TooltipTrigger>
            <TooltipContent side={tooltipSide}>
              Drag in an arc and the line follows the curve
            </TooltipContent>
          </Tooltip>
        </>
      ) : null}

      {supportsFill(tool) ? (
        <>
          <PanelDivider />
          <Tooltip>
            <TooltipTrigger asChild>
              <Toggle
                aria-label="Fill shape"
                onMouseDown={keepFocus}
                onPressedChange={(filled) => store.setBrush({ filled })}
                pressed={brush.filled}
              >
                <PaintBucket />
                Fill
              </Toggle>
            </TooltipTrigger>
            <TooltipContent side={tooltipSide}>
              Fill the shape instead of outlining it
            </TooltipContent>
          </Tooltip>
        </>
      ) : null}
    </Panel>
  );
}

const QUICK_EMOJI_COUNT = 6;

function EmojiControls({ tooltipSide }: { tooltipSide: TooltipSide }) {
  const store = useEditorStore();
  const emoji = useEditor((state) => state.brush.emoji);
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState(readRecentEmoji);

  const choose = (next: string) => {
    store.setBrush({ emoji: next });
    setRecent(rememberEmoji(next));
    setOpen(false);
  };

  const quickPicks = recent
    .filter((item) => item !== emoji)
    .slice(0, QUICK_EMOJI_COUNT);

  return (
    <>
      <Popover onOpenChange={setOpen} open={open}>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <button
                aria-label="Choose emoji"
                className="bg-secondary hover:bg-secondary/80 grid h-8 w-11 place-items-center rounded-md text-xl leading-none"
                style={{ fontFamily: EMOJI_FONT_FAMILY }}
                type="button"
              >
                {emoji}
              </button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent side={tooltipSide}>Choose emoji</TooltipContent>
        </Tooltip>
        <PopoverContent
          className="w-80 animate-none! duration-0"
          data-editor-popover=""
          side={tooltipSide}
        >
          <EmojiPicker onPick={choose} recent={recent} />
        </PopoverContent>
      </Popover>
      {quickPicks.map((item) => (
        <TooltipButton
          className="text-lg leading-none"
          key={item}
          onClick={() => choose(item)}
          onMouseDown={keepFocus}
          side={tooltipSide}
          size="icon"
          style={{ fontFamily: EMOJI_FONT_FAMILY }}
          tooltip="Recently used"
          variant="ghost"
        >
          {item}
        </TooltipButton>
      ))}
    </>
  );
}

interface CustomColorPickerProps {
  color: string;
  onChange: (color: string) => void;
  side: TooltipSide;
}

function CustomColorPicker({ color, onChange, side }: CustomColorPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <TooltipButton
        onClick={() => inputRef.current?.click()}
        side={side}
        size="icon"
        tooltip="Custom color…"
        variant="ghost"
      >
        <span
          className="border-border size-4 rounded-full border"
          style={{
            background:
              "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)",
          }}
        />
      </TooltipButton>
      <input
        aria-hidden="true"
        className="sr-only"
        onChange={(event) => onChange(event.target.value)}
        ref={inputRef}
        tabIndex={-1}
        type="color"
        value={color}
      />
    </>
  );
}

interface ToolbarButtonProps
  extends Omit<ComponentProps<typeof TooltipButton>, "children"> {
  icon: LucideIcon;
}

function ToolbarButton({ icon: Icon, ...props }: ToolbarButtonProps) {
  return (
    <TooltipButton
      onMouseDown={keepFocus}
      size="icon-lg"
      variant="ghost"
      {...props}
    >
      <Icon strokeWidth={2.25} />
    </TooltipButton>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return (
    <div className="bg-popover/95 text-popover-foreground flex items-center gap-0.5 rounded-xl border p-1 shadow-2xl backdrop-blur">
      {children}
    </div>
  );
}

function PanelDivider() {
  return (
    <Separator className="mx-1 h-5! self-center!" orientation="vertical" />
  );
}
