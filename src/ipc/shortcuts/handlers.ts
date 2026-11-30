import { z } from "zod";
import { captureHotkey } from "@/main/hotkey";
import { snipShortcut } from "@/main/shortcuts/snip-shortcut";
import type { ShortcutsStatus } from "@/shared/shortcuts";
import { procedure } from "../context";

export const status = procedure.handler(
  (): ShortcutsStatus => ({
    hotkey: captureHotkey.status,
    snip: snipShortcut.current,
  })
);

export const test = procedure
  .input(z.object({ timeoutMs: z.number().int().min(1000).max(30_000) }))
  .handler(async ({ input }) => ({
    detected: await snipShortcut.test(input.timeoutMs),
  }));
