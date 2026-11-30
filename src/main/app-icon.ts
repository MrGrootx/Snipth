import type { NativeImage } from "electron";
import { nativeImage } from "electron";
import appIconUrl from "@/assets/app-icon.png?inline";

let icon: NativeImage | undefined;


export function appIcon() {
  icon ??= nativeImage.createFromDataURL(appIconUrl);
  return icon;
}
