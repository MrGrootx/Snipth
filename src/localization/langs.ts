import type { Language } from "./language";

/**
 * Languages the UI can be shown in. Add an entry (and a locale file in
 * `locales/`) to offer another one; a language picker can then list these.
 */
export default [
  {
    key: "en",
    nativeName: "English",
    prefix: "EN-US",
  },
] as const satisfies Language[];
