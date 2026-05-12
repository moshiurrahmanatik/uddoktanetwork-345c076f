import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

const PREFIX = "lv_state:";

function read<T>(key: string, initial: T): T {
  if (typeof window === "undefined") return initial;
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (raw == null) return initial;
    return JSON.parse(raw) as T;
  } catch {
    return initial;
  }
}

/**
 * useState that persists to localStorage. State survives tab switches,
 * route changes and full page refreshes.
 */
export function usePersistentState<T>(
  key: string,
  initial: T | (() => T),
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const def = typeof initial === "function" ? (initial as () => T)() : initial;
    return read<T>(key, def);
  });
  const keyRef = useRef(key);

  useEffect(() => {
    keyRef.current = key;
  }, [key]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(PREFIX + keyRef.current, JSON.stringify(value));
    } catch {
      /* ignore quota / serialization errors */
    }
  }, [value]);

  return [value, setValue];
}

export function clearPersistentState(key?: string) {
  if (typeof window === "undefined") return;
  if (key) {
    window.localStorage.removeItem(PREFIX + key);
    return;
  }
  for (let i = window.localStorage.length - 1; i >= 0; i--) {
    const k = window.localStorage.key(i);
    if (k?.startsWith(PREFIX)) window.localStorage.removeItem(k);
  }
}
