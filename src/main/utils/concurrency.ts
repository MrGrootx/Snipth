/**
 * Returns a function that runs async tasks with at most `limit` in flight;
 * extra tasks wait in a FIFO queue.
 */
export function createLimiter(limit: number) {
  let active = 0;
  const queue: (() => void)[] = [];

  const next = () => {
    active -= 1;
    queue.shift()?.();
  };

  return async function run<T>(task: () => Promise<T>): Promise<T> {
    if (active >= limit) {
      await new Promise<void>((resolve) => queue.push(resolve));
    }
    active += 1;
    try {
      return await task();
    } finally {
      next();
    }
  };
}

/** Maps over `items` with bounded concurrency, keeping the input order. */
export function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  mapper: (item: T) => Promise<R>
): Promise<R[]> {
  const run = createLimiter(limit);
  return Promise.all(items.map((item) => run(() => mapper(item))));
}
