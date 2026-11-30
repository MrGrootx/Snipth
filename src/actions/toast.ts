import { ipc } from "@/ipc/manager";

/** Waits for the next toast to show (toast window only). */
export function nextToast() {
  return ipc.client.toast.next();
}

/** Tells the main process no toast is on screen, so it can hide the window. */
export function toastsDone() {
  return ipc.client.toast.done();
}

export function revealToastFile(id: number) {
  return ipc.client.toast.reveal({ id });
}
