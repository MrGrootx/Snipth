import { useEffect, useState } from "react";
import { getPlatform } from "@/actions/app";

/** The OS the app runs on (`"win32"`, `"darwin"`), or `null` until known. */
export function usePlatform() {
  const [platform, setPlatform] = useState<string | null>(null);

  useEffect(() => {
    getPlatform().then(setPlatform);
  }, []);

  return platform;
}
