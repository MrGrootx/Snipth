import path from "node:path";
import { fileURLToPath } from "node:url";

/** The folder of the built main-process files (`.vite/build`). */
export function getBasePath() {
  if (typeof import.meta !== "undefined" && import.meta.url) {
    return path.dirname(fileURLToPath(import.meta.url));
  }
  // The main process is bundled as CommonJS, where `__dirname` is the build
  // folder; `import.meta.dirname` is undefined there. (biome.jsonc turns off
  // the rule that would "fix" this.)
  return typeof __dirname === "undefined" ? process.cwd() : __dirname;
}
