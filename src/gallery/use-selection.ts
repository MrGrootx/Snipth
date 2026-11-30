import { useCallback, useRef, useState } from "react";


export function useSelection(order: readonly string[]) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const anchor = useRef<string | null>(null);

  const toggle = useCallback(
    (key: string, extend: boolean) => {
      const from = anchor.current ? order.indexOf(anchor.current) : -1;
      const to = order.indexOf(key);
      anchor.current = key;

      setSelected((current) => {
        const next = new Set(current);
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
