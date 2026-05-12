import { useEffect, useState } from "react";
import { getSetting, setSetting } from "@/lib/app-settings";

export type PaymentMode = "manual" | "auto";

export type PaymentConfig = {
  mode: PaymentMode;
  payment_number: string;
  account_type: string; // Personal / Send Money / Merchant
  methods: string[]; // enabled methods
  instructions: string;
};

export const DEFAULT_PAYMENT: PaymentConfig = {
  mode: "manual",
  payment_number: "01336633277",
  account_type: "Personal / Send Money",
  methods: ["bKash", "Nagad", "Rocket", "Upay", "ব্যাংক"],
  instructions: "উপরের নাম্বারে Send Money করুন, তারপর ট্রানজেকশন আইডি দিয়ে আবেদন জমা দিন। সুপার এডমিন রিভিউ করে অনুমোদন দিলে ব্যালেন্স যোগ হবে।",
};

let cached: PaymentConfig | null = null;
let pending: Promise<PaymentConfig> | null = null;

export async function loadPaymentConfig(): Promise<PaymentConfig> {
  if (cached) return cached;
  if (pending) return pending;
  pending = (async () => {
    const v = await getSetting<Partial<PaymentConfig>>("payment_config");
    cached = { ...DEFAULT_PAYMENT, ...(v ?? {}) };
    return cached;
  })();
  return pending;
}

export async function savePaymentConfig(cfg: PaymentConfig) {
  await setSetting("payment_config", cfg);
  cached = cfg;
  pending = null;
}

export function clearPaymentConfigCache() {
  cached = null;
  pending = null;
}

export function usePaymentConfig() {
  const [config, setConfig] = useState<PaymentConfig | null>(cached);
  useEffect(() => {
    let alive = true;
    loadPaymentConfig().then((c) => alive && setConfig(c));
    return () => { alive = false; };
  }, []);
  return config;
}
