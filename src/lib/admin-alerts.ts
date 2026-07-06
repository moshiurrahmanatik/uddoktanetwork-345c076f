import { supabase } from "@/integrations/supabase/client";

export type AdminAlertConfig = {
  enabled: boolean;
  telegram: { enabled: boolean; bot_token: string; chat_id: string };
  whatsapp: { enabled: boolean; phone: string; apikey: string };
  email: { enabled: boolean; address: string };
  alert_on: { recharge: boolean; signup: boolean; storage_upgrade: boolean };
};

export const DEFAULT_ADMIN_ALERTS: AdminAlertConfig = {
  enabled: false,
  telegram: { enabled: false, bot_token: "", chat_id: "" },
  whatsapp: { enabled: false, phone: "", apikey: "" },
  email: { enabled: false, address: "" },
  alert_on: { recharge: true, signup: true, storage_upgrade: true },
};

export async function getAdminAlertsConfig(): Promise<AdminAlertConfig> {
  const { data, error } = await supabase.rpc("get_admin_alerts_config" as any);
  if (error) throw error;
  return { ...DEFAULT_ADMIN_ALERTS, ...((data as any) ?? {}) };
}

export async function setAdminAlertsConfig(cfg: AdminAlertConfig): Promise<void> {
  const { error } = await supabase.rpc("set_admin_alerts_config" as any, { _config: cfg as any });
  if (error) throw error;
}
