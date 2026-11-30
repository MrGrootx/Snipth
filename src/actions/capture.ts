import { ipc } from "@/ipc/manager";
import type { FinishCaptureInput } from "@/shared/capture";

export function startCapture() {
  return ipc.client.capture.start();
}

/** Waits for this overlay's next capture frame, or the end of a capture. */
export function nextOverlayEvent() {
  return ipc.client.capture.nextEvent();
}

export function revealCapture() {
  return ipc.client.capture.ready();
}

export function finishCapture(input: FinishCaptureInput) {
  return ipc.client.capture.finish(input);
}

export function cancelCapture() {
  return ipc.client.capture.cancel();
}

export function getScreenAccess() {
  return ipc.client.capture.screenAccess();
}

export function openScreenAccessSettings() {
  return ipc.client.capture.openScreenAccess();
}
