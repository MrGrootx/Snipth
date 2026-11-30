import { ipc } from "@/ipc/manager";

export function nextToast() {
  return ipc.client.toast.next();
}


export function toastsDone(lastShownId: number) {
  return ipc.client.toast.done({ id: lastShownId });
}

export function revealToastFile(id: number) {
  return ipc.client.toast.reveal({ id });
}
