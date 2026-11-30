import { z } from "zod";
import type { Rect } from "./geometry";

export const VIEWS = {
  editor: "editor",
  main: "main",
  pin: "pin",
  toast: "toast",
} as const;

export type View = (typeof VIEWS)[keyof typeof VIEWS];

export interface CaptureFrame {
  bounds: Rect;
  drawColor: string;
  drawSize: number;
  image: string;
  platform: NodeJS.Platform;
  showMagnifier: boolean;
}

export type OverlayEvent =
  | { frame: CaptureFrame; type: "frame" }
  | { type: "end" };

export const CAPTURE_ACTIONS = ["copy", "save", "pin"] as const;
export type CaptureAction = (typeof CAPTURE_ACTIONS)[number];

const rectSchema = z.object({
  height: z.number().positive(),
  width: z.number().positive(),
  x: z.number(),
  y: z.number(),
});

export const finishCaptureSchema = z.object({
  action: z.enum(CAPTURE_ACTIONS),
  image: z.string().startsWith("data:image/png;base64,"),
  selection: rectSchema,
});

export type FinishCaptureInput = z.infer<typeof finishCaptureSchema>;

export type ScreenAccess = "granted" | "denied" | "unknown";
