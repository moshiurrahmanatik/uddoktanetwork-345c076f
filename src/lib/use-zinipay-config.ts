import { useEffect, useState } from "react";
import { getSetting, setSetting } from "@/lib/app-settings";

export type ZinipayMode = "test" | "live";

export type ZinipayConfig = {
  enabled: boolean;
  mode: ZinipayMode;
  merchant_label: string;
  min_amount: number;
  site_url: string;
  updated_at: string | null;
};

export const DEFAULT_ZINIPAY: ZinipayConfig = {
  enabled: false,
  mode: "test",
  merchant_label: "Uddokta Network",
  min_amount: 60,
  site_url: "",
  updated_at: null,
};

let cached: ZinipayConfig | null = null;
let pending: Promise<ZinipayConfig> | null = null;

export async function loadZinipayConfig(): Promise<ZinipayConfig> {
  if (cached) return cached;
  if (pending) return pending;
  pending = (async () => {
    const v = await getSetting<Partial<ZinipayConfig>>("zinipay_config");
    cached = { ...DEFAULT_ZINIPAY, ...(v ?? {}) };
    return cached;
  })();
  return pending;
}

export async function saveZinipayConfig(cfg: ZinipayConfig) {
  const next = { ...cfg, updated_at: new Date().toISOString() };
  await setSetting("zinipay_config", next);
  cached = next;
  pending = null;
}

export function clearZinipayConfigCache() {
  cached = null;
  pending = null;
}

export function useZinipayConfig() {
  const [config, setConfig] = useState<ZinipayConfig | null>(cached);
  useEffect(() => {
    let alive = true;
    loadZinipayConfig().then((c) => alive && setConfig(c));
    return () => { alive = false; };
  }, []);
  return config;
}
