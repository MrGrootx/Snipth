import { ipc } from "@/ipc/manager";

export function listGallery() {
  return ipc.client.gallery.list();
}

export function trashScreenshots(names: string[]) {
  return ipc.client.gallery.trash({ names });
}

export function copyScreenshot(name: string) {
  return ipc.client.gallery.copy({ name });
}

export function revealScreenshot(name: string) {
  return ipc.client.gallery.reveal({ name });
}

export function openScreenshot(name: string) {
  return ipc.client.gallery.openExternal({ name });
}
