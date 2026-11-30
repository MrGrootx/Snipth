import { useEffect, useState } from "react";
import { getPlatform } from "@/actions/app";

export function usePlatform() {
  const [platform, setPlatform] = useState<string | null>(null);

  useEffect(() => {
    getPlatform().then(setPlatform);
  }, []);

  return platform;
}

export function usePlatformLabels() {
  const isMac = usePlatform() === "darwin";
  return {
    isMac,
    mod: isMac ? "⌘" : "Ctrl",
    trash: isMac ? "Trash" : "Recycle Bin",
  };
}
