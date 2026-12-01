import { expect, test } from "vitest";
import { APP } from "@/shared/app-config";
import { formatFileName } from "@/shared/file-name";

const date = new Date(2026, 0, 5, 9, 7, 3);

test("expands date and time tokens", () => {
  expect(formatFileName("Shot {YYYY}-{MM}-{DD} {HH}.{mm}.{ss}", date)).toBe(
    "Shot 2026-01-05 09.07.03"
  );
});

test("leaves unknown tokens alone", () => {
  expect(formatFileName("{YYYY}-{nope}", date)).toBe("2026-{nope}");
});

test("replaces characters that are invalid in file names", () => {
  expect(formatFileName('a/b\\c:d*e?f"g<h>i|j', date)).toBe(
    "a-b-c-d-e-f-g-h-i-j"
  );
});

test("drops trailing dots and spaces, which Windows strips anyway", () => {
  expect(formatFileName("capture. . ", date)).toBe("capture");
});

test("falls back to a default name when nothing is left", () => {
  expect(formatFileName("  ", date)).toBe(APP.name);
});
