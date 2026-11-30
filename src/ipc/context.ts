import { ORPCError, os } from "@orpc/server";
import type { WebContents } from "electron";
import { BrowserWindow } from "electron";

/** Every IPC call knows which renderer sent it. */
export interface IpcContext {
  sender: WebContents;
}

export const procedure = os.$context<IpcContext>();

/** Adds the sender's BrowserWindow to the context. */
export const withWindow = procedure.middleware(({ context, next }) => {
  const window = BrowserWindow.fromWebContents(context.sender);
  if (!window) {
    throw new ORPCError("NOT_FOUND", { message: "Sender has no window." });
  }
  return next({ context: { window } });
});
