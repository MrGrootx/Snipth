import { z } from "zod";
import type { Rect } from "./geometry";

/** Which UI a renderer window shows; passed to it as the `view` query param. */
export const VIEWS = {
  editor: "editor",
  main: "main",
  pin: "pin",
} as const;

export type View = (typeof VIEWS)[keyof typeof VIEWS];

/** What a capture overlay needs to show the screenshot of its display. */
export interface CaptureFrame {
  /** The display's size in DIPs; overlay coordinates use this space. */
  bounds: Rect;
  drawColor: string;
  drawSize: number;
  /** PNG data URL at the display's native (physical) resolution. */
  image: string;
  platform: NodeJS.Platform;
  showMagnifier: boolean;
}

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
  /** PNG data URL of the cropped, annotated selection. */
  image: z.string().startsWith("data:image/png;base64,"),
  /** The selection in overlay (display DIP) coordinates. */
  selection: rectSchema,
});

export type FinishCaptureInput = z.infer<typeof finishCaptureSchema>;

export const startCaptureSchema = z
  .object({ delaySeconds: z.number().int().min(0).max(30).default(0) })
  .default({ delaySeconds: 0 });

export type ScreenAccess = "granted" | "denied" | "unknown";
