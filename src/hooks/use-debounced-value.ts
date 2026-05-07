import { useEffect, useState } from "react";

/** Returns `value` after `delay` ms of no changes. `pending` is true while waiting. */
export function useDebouncedValue<T>(value: T, delay = 250): { debounced: T; pending: boolean } {
  const [debounced, setDebounced] = useState(value);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (debounced === value) {
      setPending(false);
      return;
    }
    setPending(true);
    const t = setTimeout(() => {
      setDebounced(value);
      setPending(false);
    }, delay);
    return () => clearTimeout(t);
  }, [value, delay, debounced]);

  return { debounced, pending };
}
