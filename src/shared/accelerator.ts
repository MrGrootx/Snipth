const STANDALONE_KEY = /^(?:F\d{1,2}|PrintScreen)$/u;
const LETTER_CODE = /^Key[A-Z]$/u;
const DIGIT_CODE = /^Digit\d$/u;
const FUNCTION_CODE = /^F\d{1,2}$/u;
const NUMPAD_CODE = /^Numpad\d$/u;

/**
 * Converts a keyboard event into an Electron accelerator string such as
 * `Control+Shift+X`. Returns `null` while only modifiers are held or when the
 * key cannot be used as a global shortcut.
 */
export function acceleratorFromEvent(
  event: Pick<
    KeyboardEvent,
    "altKey" | "code" | "ctrlKey" | "key" | "metaKey" | "shiftKey"
  >,
  isMac: boolean
): string | null {
  const key = acceleratorKey(event.code, event.key);
  if (!key) {
    return null;
  }

  const parts: string[] = [];
  if (event.ctrlKey) {
    parts.push("Control");
  }
  if (event.metaKey) {
    parts.push(isMac ? "Command" : "Super");
  }
  if (event.altKey) {
    parts.push(isMac ? "Option" : "Alt");
  }
  if (event.shiftKey) {
    parts.push("Shift");
  }

  // A bare letter would steal normal typing system-wide, so require a
  // modifier unless the key is one that is never typed (F-keys, PrintScreen).
  const standalone = STANDALONE_KEY.test(key);
  if (parts.length === 0 && !standalone) {
    return null;
  }

  parts.push(key);
  return parts.join("+");
}

const NAMED_KEYS: Record<string, string> = {
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
  ArrowUp: "Up",
  Backquote: "`",
  Backslash: "\\",
  BracketLeft: "[",
  BracketRight: "]",
  Comma: ",",
  Delete: "Delete",
  End: "End",
  Equal: "=",
  Home: "Home",
  Insert: "Insert",
  Minus: "-",
  PageDown: "PageDown",
  PageUp: "PageUp",
  Period: ".",
  PrintScreen: "PrintScreen",
  Quote: "'",
  Semicolon: ";",
  Slash: "/",
  Space: "Space",
  Tab: "Tab",
};

function acceleratorKey(code: string, key: string): string | null {
  // `code` describes the physical key, so the result does not depend on the
  // keyboard layout or on Shift changing the produced character.
  if (LETTER_CODE.test(code)) {
    return code.slice(3);
  }
  if (DIGIT_CODE.test(code)) {
    return code.slice(5);
  }
  if (FUNCTION_CODE.test(code)) {
    return code;
  }
  if (NUMPAD_CODE.test(code)) {
    return `num${code.slice(6)}`;
  }

  return NAMED_KEYS[code] ?? NAMED_KEYS[key] ?? null;
}

/** Makes an accelerator readable, e.g. `Command+Shift+X` → `⌘ ⇧ X`. */
export function formatAccelerator(accelerator: string, isMac: boolean) {
  const macSymbols: Record<string, string> = {
    Alt: "⌥",
    Command: "⌘",
    CommandOrControl: "⌘",
    Control: "⌃",
    Option: "⌥",
    Shift: "⇧",
  };
  const parts = accelerator.split("+");

  if (isMac) {
    return parts.map((part) => macSymbols[part] ?? part);
  }

  return parts.map((part) => {
    if (part === "CommandOrControl" || part === "Control") {
      return "Ctrl";
    }
    if (part === "Super") {
      return "Win";
    }
    return part;
  });
}
