import { useTranslation } from "react-i18next";


function detectPlatform(): NodeJS.Platform {
  const name = navigator.platform.toLowerCase();
  if (name.startsWith("mac")) {
    return "darwin";
  }
  if (name.startsWith("win")) {
    return "win32";
  }
  return "linux";
}

const PLATFORM = detectPlatform();

export function usePlatform(): NodeJS.Platform {
  return PLATFORM;
}

export function usePlatformLabels() {
  const { t } = useTranslation();
  const isMac = PLATFORM === "darwin";
  return {
    isMac,
    mod: isMac ? "⌘" : "Ctrl",
    trash: t(isMac ? "common.trash.mac" : "common.trash.win"),
  };
}
