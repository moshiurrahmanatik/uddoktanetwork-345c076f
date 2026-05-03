// Persistent app settings (OCR toggle, confidence threshold).
import { useSyncExternalStore } from "react";

export type Settings = {
  ocrEnabled: boolean; // run Tesseract OCR fallback for scanned PDFs
  ocrAlwaysOn: boolean; // skip text-layer attempt and OCR every page
  ocrLang: string; // tesseract language code, e.g. "ben+eng"
  lowConfidenceThreshold: number; // chars per page below which we treat the PDF as scanned
};

const DEFAULTS: Settings = {
  ocrEnabled: false,
  ocrAlwaysOn: false,
  ocrLang: "ben+eng",
  lowConfidenceThreshold: 80,
};

const KEY = "voteriq:settings:v1";

let state: Settings = DEFAULTS;
const listeners = new Set<() => void>();
let hydrated = false;

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

export const settingsStore = {
  get: () => {
    hydrate();
    return state;
  },
  set: (patch: Partial<Settings>) => {
    hydrate();
    state = { ...state, ...patch };
    persist();
    listeners.forEach((l) => l());
  },
  subscribe: (l: () => void) => {
    hydrate();
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useSettings(): Settings {
  return useSyncExternalStore(
    settingsStore.subscribe,
    () => settingsStore.get(),
    () => DEFAULTS,
  );
}
