import { useCallback, useRef, useState } from "react";

/**
 * Multi-selection by key, with the usual modifiers: a plain toggle, and
 * Shift to extend from the last clicked item over the current order.
 */
export function useSelection(order: readonly string[]) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const anchor = useRef<string | null>(null);

  const toggle = useCallback(
    (key: string, extend: boolean) => {
      setSelected((current) => {
        const next = new Set(current);
        const from = anchor.current ? order.indexOf(anchor.current) : -1;
        const to = order.indexOf(key);

        if (extend && from !== -1 && to !== -1) {
          const [start, end] = from < to ? [from, to] : [to, from];
          for (const item of order.slice(start, end + 1)) {
            next.add(item);
          }
        } else if (next.has(key)) {
          next.delete(key);
        } else {
          next.add(key);
        }
        return next;
      });
      anchor.current = key;
    },
    [order]
  );

  const selectAll = useCallback(() => setSelected(new Set(order)), [order]);

  const clear = useCallback(() => {
    setSelected(new Set());
    anchor.current = null;
  }, []);

  return { clear, selectAll, selected, toggle };
}
