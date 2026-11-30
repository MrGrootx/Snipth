import { expect, test } from "vitest";
import { createLimiter, mapLimit } from "@/main/utils/concurrency";

test("never runs more than the limit at once", async () => {
  const run = createLimiter(2);
  let active = 0;
  let peak = 0;

  await Promise.all(
    Array.from({ length: 8 }, () =>
      run(async () => {
        active += 1;
        peak = Math.max(peak, active);
        await new Promise((resolve) => setTimeout(resolve, 5));
        active -= 1;
      })
    )
  );

  expect(peak).toBe(2);
});

test("keeps results in input order", async () => {
  const doubled = await mapLimit([3, 1, 2], 2, async (value) => {
    await new Promise((resolve) => setTimeout(resolve, value * 3));
    return value * 2;
  });
  expect(doubled).toEqual([6, 2, 4]);
});

test("a failing task frees its slot", async () => {
  const run = createLimiter(1);
  await expect(run(() => Promise.reject(new Error("boom")))).rejects.toThrow();
  await expect(run(() => Promise.resolve("ok"))).resolves.toBe("ok");
});
