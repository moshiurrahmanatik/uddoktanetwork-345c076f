// Global site/app branding — editable from super admin panel.
// Stored in app_settings.value under key "branding".
import { useSyncExternalStore, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getSetting, setSetting } from "@/lib/app-settings";
import udcLogoDefault from "@/assets/udc-logo.png";

export type Branding = {
  siteName: string;
  shortName: string;
  tagline: string;
  logoUrl: string;
  faviconUrl: string;
};

export const DEFAULT_BRANDING: Branding = {
  siteName: "উদ্যোক্তা ব্যবস্থাপনা",
  shortName: "উদ্যোক্তা",
  tagline: "Uddokta Management",
  logoUrl: udcLogoDefault,
  faviconUrl: "/favicon.png",
};

const KEY = "udc:branding:v1";
let state: Branding = DEFAULT_BRANDING;
let hydrated = false;
let remoteFetched = false;
const listeners = new Set<() => void>();

function emit() { listeners.forEach((l) => l()); }

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = { ...DEFAULT_BRANDING, ...JSON.parse(raw) };
  } catch { /* ignore */ }
}

function persistLocal() {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
}

function applyDocument() {
  if (typeof document === "undefined") return;
  try {
    // Update favicon
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    if (state.faviconUrl) link.href = state.faviconUrl;
  } catch { /* ignore */ }
}

export const brandingStore = {
  get: () => { hydrate(); return state; },
  set: (patch: Partial<Branding>) => {
    hydrate();
    state = { ...state, ...patch };
    persistLocal();
    applyDocument();
    emit();
  },
  subscribe: (l: () => void) => { hydrate(); listeners.add(l); return () => listeners.delete(l); },
  loadRemote: async () => {
    if (remoteFetched) return;
    remoteFetched = true;
    const val = await getSetting<Partial<Branding>>("branding");
    if (val) brandingStore.set(val);
    else applyDocument();
  },
  saveRemote: async (patch: Partial<Branding>) => {
    brandingStore.set(patch);
    await setSetting("branding", state);
  },
};

export function useBranding(): Branding {
  useEffect(() => { void brandingStore.loadRemote(); }, []);
  return useSyncExternalStore(
    brandingStore.subscribe,
    () => brandingStore.get(),
    () => DEFAULT_BRANDING,
  );
}

export async function uploadBrandingAsset(file: File, kind: "logo" | "favicon"): Promise<string> {
  const ext = file.name.split(".").pop() || "png";
  const path = `branding/${kind}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from("developer-assets")
    .upload(path, file, { upsert: true, contentType: file.type });
  if (error) throw error;
  const { data } = supabase.storage.from("developer-assets").getPublicUrl(path);
  return data.publicUrl;
}
