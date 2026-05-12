import { useEffect, useState } from "react";
import { getSetting } from "@/lib/app-settings";

export type AdBanner = {
  image_url: string;
  link_url: string;
  alt: string;
};

export type AdsConfig = {
  enabled: boolean;
  test_mode: boolean;
  adsense_client: string; // e.g. ca-pub-XXXXXXXXXXXX
  slot_header: string;
  slot_footer: string;
  slot_sidebar: string;
  slot_inline: string;
  custom_html_header: string;
  custom_html_footer: string;
  hide_for_admin: boolean;
  banner_header: AdBanner;
  banner_footer: AdBanner;
  banner_sidebar: AdBanner;
  banner_inline: AdBanner;
};

const EMPTY_BANNER: AdBanner = { image_url: "", link_url: "", alt: "" };

export const DEFAULT_ADS: AdsConfig = {
  enabled: false,
  test_mode: false,
  adsense_client: "",
  slot_header: "",
  slot_footer: "",
  slot_sidebar: "",
  slot_inline: "",
  custom_html_header: "",
  custom_html_footer: "",
  hide_for_admin: true,
  banner_header: { ...EMPTY_BANNER },
  banner_footer: { ...EMPTY_BANNER },
  banner_sidebar: { ...EMPTY_BANNER },
  banner_inline: { ...EMPTY_BANNER },
};

let cached: AdsConfig | null = null;
let pending: Promise<AdsConfig> | null = null;

export async function loadAdsConfig(): Promise<AdsConfig> {
  if (cached) return cached;
  if (pending) return pending;
  pending = (async () => {
    const v = await getSetting<Partial<AdsConfig>>("ads_config");
    cached = { ...DEFAULT_ADS, ...(v ?? {}) };
    return cached;
  })();
  return pending;
}

export function clearAdsConfigCache() {
  cached = null;
  pending = null;
}

export function useAdsConfig() {
  const [config, setConfig] = useState<AdsConfig | null>(cached);
  useEffect(() => {
    let alive = true;
    loadAdsConfig().then((c) => alive && setConfig(c));
    return () => { alive = false; };
  }, []);
  return config;
}

let adsenseLoaded = false;
export function ensureAdsenseScript(client: string) {
  if (typeof window === "undefined" || !client) return;
  if (adsenseLoaded) return;
  const existing = document.querySelector<HTMLScriptElement>('script[data-ads="adsense"]');
  if (existing) { adsenseLoaded = true; return; }
  const s = document.createElement("script");
  s.async = true;
  s.crossOrigin = "anonymous";
  s.dataset.ads = "adsense";
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
  document.head.appendChild(s);
  adsenseLoaded = true;
}
