import { ipc } from "@/ipc/manager";
import type { Point } from "@/shared/geometry";

export function getPinImage() {
  return ipc.client.pin.getImage();
}

export function movePin(position: Point) {
  return ipc.client.pin.moveTo(position);
}

export function zoomPin(steps: number) {
  return ipc.client.pin.zoom({ steps });
}

export function resetPinZoom() {
  return ipc.client.pin.resetZoom();
}

export function showPinMenu() {
  return ipc.client.pin.showMenu();
}

export function closePin() {
  return ipc.client.pin.close();
}
