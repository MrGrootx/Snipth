import { APP } from "./app-config";

const pad = (value: number, length = 2) => String(value).padStart(length, "0");

const TOKENS: Record<string, (date: Date) => string> = {
  DD: (date) => pad(date.getDate()),
  HH: (date) => pad(date.getHours()),
  MM: (date) => pad(date.getMonth() + 1),
  mm: (date) => pad(date.getMinutes()),
  ss: (date) => pad(date.getSeconds()),
  YYYY: (date) => String(date.getFullYear()),
};

export const FILE_NAME_TOKENS = Object.keys(TOKENS).map((key) => `{${key}}`);

/** Characters Windows and macOS refuse (or that break paths) in file names. */
const INVALID_FILE_NAME_CHARS = /[<>:"/\\|?*]/gu;
const TOKEN = /\{(?<token>\w+)\}/gu;
/** Windows silently drops trailing dots and spaces from file names. */
const TRAILING_DOTS_AND_SPACES = /[\s.]+$/u;

/**
 * Expands `{YYYY}`-style tokens in a pattern and strips characters that are
 * not allowed in file names. Unknown tokens are left as they are.
 */
export function formatFileName(pattern: string, date = new Date()) {
  const expanded = pattern.replace(TOKEN, (match, token: string) => {
    const format = TOKENS[token];
    return format ? format(date) : match;
  });

  const cleaned = expanded
    .replace(INVALID_FILE_NAME_CHARS, "-")
    .replace(TRAILING_DOTS_AND_SPACES, "")
    .trim();

  return cleaned || APP.name;
}
