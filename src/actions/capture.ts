import { ipc } from "@/ipc/manager";
import type { FinishCaptureInput } from "@/shared/capture";

export function startCapture(delaySeconds = 0) {
  return ipc.client.capture.start({ delaySeconds });
}

export function getCaptureFrame() {
  return ipc.client.capture.getFrame();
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
