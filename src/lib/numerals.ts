// Global Bengali numeral preference (১২৩ vs 123).
import { useSyncExternalStore } from "react";

const KEY = "uddokta:numerals:bn";
let bn = true;
const listeners = new Set<() => void>();
let hydrated = false;

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw !== null) bn = raw === "1";
  } catch { /* ignore */ }
}

export const numeralStore = {
  get: () => { hydrate(); return bn; },
  set: (v: boolean) => {
    hydrate();
    bn = v;
    try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* ignore */ }
    listeners.forEach((l) => l());
  },
  toggle: () => numeralStore.set(!numeralStore.get()),
  subscribe: (l: () => void) => { hydrate(); listeners.add(l); return () => listeners.delete(l); },
};

export function useBnNumerals(): boolean {
  return useSyncExternalStore(numeralStore.subscribe, () => numeralStore.get(), () => true);
}

const BN_MAP = "০১২৩৪৫৬৭৮৯";
const EN_MAP = "0123456789";

/** Format any string/number based on current global numeral preference. */
export function formatNum(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  const isBn = numeralStore.get();
  if (isBn) return s.replace(/[0-9]/g, (d) => BN_MAP[Number(d)]);
  return s.replace(/[০-৯]/g, (d) => EN_MAP[BN_MAP.indexOf(d)]);
}

/** Hook variant — re-renders when preference changes. */
export function useFormatNum() {
  const isBn = useBnNumerals();
  return (v: string | number | null | undefined) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    if (isBn) return s.replace(/[0-9]/g, (d) => BN_MAP[Number(d)]);
    return s.replace(/[০-৯]/g, (d) => EN_MAP[BN_MAP.indexOf(d)]);
  };
}
