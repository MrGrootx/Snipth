import path from "node:path";
import { fileURLToPath } from "node:url";

export function getBasePath() {
  if (typeof import.meta !== "undefined" && import.meta.url) {
    return path.dirname(fileURLToPath(import.meta.url));
  }

  return typeof __dirname === "undefined" ? process.cwd() : __dirname;
}
