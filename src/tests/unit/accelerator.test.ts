import { describe, expect, test } from "vitest";
import { acceleratorFromEvent, formatAccelerator } from "@/shared/accelerator";

const keys = (
  overrides: Partial<Parameters<typeof acceleratorFromEvent>[0]>
) => ({
  altKey: false,
  code: "",
  ctrlKey: false,
  key: "",
  metaKey: false,
  shiftKey: false,
  ...overrides,
});

describe("acceleratorFromEvent", () => {
  test("builds modifier combinations from the physical key", () => {
    const event = keys({
      code: "KeyX",
      ctrlKey: true,
      key: "X",
      shiftKey: true,
    });
    expect(acceleratorFromEvent(event, false)).toBe("Control+Shift+X");
  });

  test("uses macOS modifier names on a Mac", () => {
    const event = keys({
      altKey: true,
      code: "Digit2",
      key: "™",
      metaKey: true,
    });
    expect(acceleratorFromEvent(event, true)).toBe("Command+Option+2");
  });

  test("waits while only modifiers are held", () => {
    expect(
      acceleratorFromEvent(
        keys({ code: "ShiftLeft", key: "Shift", shiftKey: true }),
        false
      )
    ).toBeNull();
  });

  test("rejects a bare letter, which would block normal typing", () => {
    expect(
      acceleratorFromEvent(keys({ code: "KeyA", key: "a" }), false)
    ).toBeNull();
  });

  test("allows keys that are never typed on their own", () => {
    expect(
      acceleratorFromEvent(
        keys({ code: "PrintScreen", key: "PrintScreen" }),
        false
      )
    ).toBe("PrintScreen");
    expect(acceleratorFromEvent(keys({ code: "F9", key: "F9" }), false)).toBe(
      "F9"
    );
  });
});

describe("formatAccelerator", () => {
  test("uses symbols on macOS", () => {
    expect(formatAccelerator("Command+Shift+X", true)).toEqual(["⌘", "⇧", "X"]);
  });

  test("uses familiar names on Windows", () => {
    expect(formatAccelerator("CommandOrControl+Super+A", false)).toEqual([
      "Ctrl",
      "Win",
      "A",
    ]);
  });
});
